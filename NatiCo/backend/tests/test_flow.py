"""Prueba de flujo completo contra PostgreSQL real.

Uso:
    export DATABASE_URL=postgresql://usuario:clave@host/db   # base de PRUEBAS (se vacían las tablas)
    export SUPERADMIN_USERNAME=@superadmin SUPERADMIN_PASSWORD=Clave12345
    pytest -q
"""
import asyncio
import os
from datetime import date, datetime, timedelta, timezone

import httpx
from sqlalchemy import text

from app.core.database import SessionLocal, engine
from app.main import app, bootstrap_superadmin

SUPER = {"username": os.environ.get("SUPERADMIN_USERNAME", "@superadmin"), "password": os.environ.get("SUPERADMIN_PASSWORD", "Clave12345")}


async def _reset():
    async with SessionLocal() as s:
        await s.execute(text(
            "TRUNCATE event_entries, events, loan_payments, loans, savings_movements, "
            "natillera_members, natilleras, users RESTART IDENTITY CASCADE"
        ))
        await s.commit()
    await bootstrap_superadmin()


def _auth(token):
    return {"Authorization": f"Bearer {token}"}


async def _flow():
    await _reset()
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://t") as c:
        # ---------- login superadmin ----------
        r = await c.post("/api/auth/login", json=SUPER)
        assert r.status_code == 200, r.text
        sa = r.json()["access_token"]
        assert (await c.post("/api/auth/login", json={"username": "superadmin", "password": "mala"})).status_code == 401

        # ---------- superadmin crea administrador + natillera ----------
        admin_payload = {
            "full_name": "Laura Bello Rojas", "cedula": "1020304050", "fecha_nacimiento": "1988-04-12",
            "fecha_expedicion_cedula": "2006-04-20", "username": "Laura.Bello", "email": "Laura@Mail.com",
            "whatsapp": "3001234567", "password": "Admin12345", "natillera_name": "Natillera Bello",
            "start_date": "2026-01-15",
        }
        r = await c.post("/api/superadmin/admins", json=admin_payload, headers=_auth(sa))
        assert r.status_code == 201, r.text
        adm = r.json()
        assert adm["username"] == "@laura.bello" and adm["join_code"].startswith("NATI-NATILLERABELLO") or adm["join_code"].startswith("NATI-")
        code = adm["join_code"]
        # duplicado
        assert (await c.post("/api/superadmin/admins", json=admin_payload, headers=_auth(sa))).status_code == 409

        # el admin no puede usar rutas de superadmin
        r = await c.post("/api/auth/login", json={"username": "@laura.bello", "password": "Admin12345"})
        assert r.status_code == 200
        ad = r.json()["access_token"]
        assert (await c.get("/api/superadmin/metrics", headers=_auth(ad))).status_code == 403
        assert (await c.get("/api/admin/natillera", headers=_auth(sa))).status_code == 403

        # ---------- plazo de ingreso ----------
        past = (datetime.now(timezone.utc) - timedelta(hours=1)).isoformat()
        future = (datetime.now(timezone.utc) + timedelta(days=3)).isoformat()
        assert (await c.patch("/api/admin/natillera/join-window", json={"join_deadline": past}, headers=_auth(ad))).status_code == 200

        socio_payload = {
            "full_name": "Carlos Pérez Díaz", "cedula": "80111222", "fecha_nacimiento": "1990-06-01",
            "fecha_expedicion_cedula": "2008-06-10", "username": "@carlos.perez", "email": "carlos@mail.com",
            "whatsapp": "3109998888", "banco": "Bancolombia", "numero_cuenta_bancaria": "12345678901",
            "join_code": code, "password": "Socio12345",
        }
        r = await c.post("/api/auth/register-socio", json=socio_payload)
        assert r.status_code == 403, r.text  # fuera de plazo

        await c.patch("/api/admin/natillera/join-window", json={"join_deadline": future}, headers=_auth(ad))
        r = await c.post("/api/auth/register-socio", json=socio_payload)
        assert r.status_code == 201, r.text
        so = r.json()["access_token"]
        socio_id = r.json()["user"]["id"]

        r = await c.post("/api/auth/register-socio", json={**socio_payload, "full_name": "Ana Gómez Ruiz", "cedula": "52999888", "username": "@ana.gomez", "email": "ana@mail.com"})
        assert r.status_code == 201, r.text
        ana_id = r.json()["user"]["id"]
        # código inexistente
        assert (await c.post("/api/auth/register-socio", json={**socio_payload, "join_code": "NATI-NOEXISTE-26", "cedula": "1", "username": "@x.y.z", "email": "x@y.com"})).status_code in (404, 422)

        # sugerencias de usuario
        r = await c.get("/api/auth/username-suggestions", params={"full_name": "Carlos Pérez"})
        assert "@carlos.perez" not in r.json()["suggestions"] and r.json()["suggestions"]

        # ---------- ahorros ----------
        now = datetime.now(timezone.utc).isoformat()
        dep = {"socio_id": socio_id, "amount": 500000, "occurred_at": now, "payment_method": "transferencia"}
        assert (await c.post("/api/admin/savings/deposit", json=dep, headers=_auth(ad))).status_code == 201
        assert (await c.post("/api/admin/savings/deposit", json={**dep, "socio_id": ana_id, "amount": 300000, "payment_method": "efectivo"}, headers=_auth(ad))).status_code == 201
        assert (await c.post("/api/admin/savings/deposit", json={**dep, "payment_method": "cheque"}, headers=_auth(ad))).status_code == 422
        # descuento: motivo corto, saldo insuficiente, ok
        assert (await c.post("/api/admin/savings/deduct", json={"socio_id": socio_id, "amount": 1000, "reason": "no"}, headers=_auth(ad))).status_code == 422
        r = await c.post("/api/admin/savings/deduct", json={"socio_id": socio_id, "amount": 9999999, "reason": "Retiro anticipado"}, headers=_auth(ad))
        assert r.status_code == 400 and "insuficiente" in r.text.lower()
        assert (await c.post("/api/admin/savings/deduct", json={"socio_id": socio_id, "amount": 100000, "reason": "Retiro anticipado"}, headers=_auth(ad))).status_code == 201

        r = await c.get("/api/admin/savings/ranking", headers=_auth(ad))
        rk = r.json()
        assert [i["full_name"] for i in rk["items"]] == ["Carlos Pérez Díaz", "Ana Gómez Ruiz"], rk
        assert rk["items"][0]["neto"] == 400000 and rk["total"] == 700000
        assert abs(rk["items"][0]["participacion"] - 57.14) < 0.01

        # ---------- préstamos ----------
        r = await c.post("/api/admin/loans", json={"socio_id": socio_id, "principal_amount": 1000000, "interest_rate_percent": 2.5, "term_months": 6}, headers=_auth(ad))
        assert r.status_code == 201, r.text
        loan_id = r.json()["id"]
        assert r.json()["interest_due"] == 25000
        r = await c.post(f"/api/admin/loans/{loan_id}/payments", json={"payment_amount": 125000}, headers=_auth(ad))
        assert r.status_code == 201, r.text
        p = r.json()
        assert (p["interest_covered"], p["principal_covered"], p["balance_after"]) == (25000, 100000, 900000), p
        assert (await c.post(f"/api/admin/loans/{loan_id}/payments", json={"payment_amount": 5000000}, headers=_auth(ad))).status_code == 400
        r = await c.post(f"/api/admin/loans/{loan_id}/payments", json={"payment_amount": 922500}, headers=_auth(ad))
        assert r.status_code == 201 and r.json()["balance_after"] == 0, r.text
        loans = (await c.get("/api/admin/loans", headers=_auth(ad))).json()
        assert loans[0]["status"] == "pagado" and loans[0]["total_interest_paid"] == 47500, loans
        assert (await c.post(f"/api/admin/loans/{loan_id}/payments", json={"payment_amount": 10}, headers=_auth(ad))).status_code == 400

        # ---------- rifa ----------
        ev = {"event_type": "rifa", "title": "Rifa de diciembre", "event_date": "2026-12-20", "ticket_price": 10000,
              "prize_amount": 150000, "uses_natillera_fund": True, "natillera_investment": 50000}
        r = await c.post("/api/admin/events", json=ev, headers=_auth(ad))
        assert r.status_code == 201, r.text
        ev_id = r.json()["id"]
        assert (await c.post("/api/admin/events", json={**ev, "ticket_price": 0}, headers=_auth(ad))).status_code == 422
        r = await c.post(f"/api/admin/events/{ev_id}/entries", json={"socio_id": socio_id, "assigned_number": "07"}, headers=_auth(ad))
        assert r.status_code == 201, r.text
        assert (await c.post(f"/api/admin/events/{ev_id}/entries", json={"socio_id": ana_id, "assigned_number": "07"}, headers=_auth(ad))).status_code == 409
        r = await c.post(f"/api/admin/events/{ev_id}/entries", json={"socio_id": ana_id, "assigned_number": "12"}, headers=_auth(ad))
        entries = {e["assigned_number"]: e for e in r.json()["entries"]}
        # ganador sin pago -> error
        assert (await c.post(f"/api/admin/events/{ev_id}/winner", json={"entry_id": entries["07"]["id"]}, headers=_auth(ad))).status_code == 400
        r = await c.patch(f"/api/admin/events/{ev_id}/entries/{entries['07']['id']}/payment", json={"is_paid": True}, headers=_auth(ad))
        assert r.status_code == 200 and r.json()["collected"] == 10000
        r = await c.post(f"/api/admin/events/{ev_id}/winner", json={"entry_id": entries["07"]["id"]}, headers=_auth(ad))
        assert r.status_code == 200 and r.json()["winner_name"] == "Carlos Pérez Díaz"

        # ---------- socio ----------
        r = await c.get("/api/socio/me/events", headers=_auth(so))
        assert r.json()[0]["won"] is True and r.json()[0]["prize_added_to_savings"] is False
        # Ana no puede reclamar el premio de Carlos
        r = await c.post("/api/auth/login", json={"username": "@ana.gomez", "password": "Socio12345"})
        an = r.json()["access_token"]
        assert (await c.post(f"/api/socio/events/{ev_id}/claim-to-savings", headers=_auth(an))).status_code == 403
        assert (await c.get("/api/admin/natillera", headers=_auth(so))).status_code == 403
        # Carlos sí
        r = await c.post(f"/api/socio/events/{ev_id}/claim-to-savings", headers=_auth(so))
        assert r.status_code == 200, r.text
        assert (await c.post(f"/api/socio/events/{ev_id}/claim-to-savings", headers=_auth(so))).status_code == 400  # no doble cobro
        r = await c.get("/api/socio/me/summary", headers=_auth(so))
        s = r.json()
        assert s["ahorro_neto"] == 550000 and s["premios"] == 150000 and s["intereses_pagados"] == 47500 and s["saldo_prestamos"] == 0, s
        assert s["posicion"] == 1 and s["total_socios"] == 2
        assert len((await c.get("/api/socio/me/movements", headers=_auth(so))).json()) == 3
        loans = (await c.get("/api/socio/me/loans", headers=_auth(so))).json()
        assert len(loans) == 1 and len(loans[0]["payments"]) == 2

        # ---------- recuperar contraseña ----------
        r = await c.post("/api/auth/recover-password/verify", json={"cedula": "80111222", "fecha_expedicion_cedula": "2001-01-01"})
        assert r.status_code == 400
        r = await c.post("/api/auth/recover-password/verify", json={"cedula": "80111222", "fecha_expedicion_cedula": "2008-06-10"})
        assert r.status_code == 200, r.text
        r = await c.post("/api/auth/recover-password/reset", json={"reset_token": r.json()["reset_token"], "new_password": "Nueva12345"})
        assert r.status_code == 200
        assert (await c.post("/api/auth/login", json={"username": "@carlos.perez", "password": "Nueva12345"})).status_code == 200
        # un token normal no sirve como token de recuperación
        assert (await c.post("/api/auth/recover-password/reset", json={"reset_token": so, "new_password": "Otra12345"})).status_code == 401

        # ---------- métricas globales y suspensión ----------
        r = await c.get("/api/superadmin/metrics", headers=_auth(sa))
        m = r.json()
        assert m["capital_consolidado"] == 850000 and m["natilleras_activas"] == 1 and m["administradores"] == 1 and m["socios"] == 2, m
        r = await c.patch(f"/api/superadmin/admins/{adm['id']}/status", json={"is_active": False}, headers=_auth(sa))
        assert r.status_code == 200 and r.json()["is_active"] is False
        assert (await c.post("/api/auth/login", json={"username": "@laura.bello", "password": "Admin12345"})).status_code == 403
        assert (await c.get("/api/admin/natillera", headers=_auth(ad))).status_code == 403
        r = await c.patch(f"/api/superadmin/admins/{adm['id']}/status", json={"is_active": True}, headers=_auth(sa))
        assert r.json()["is_active"] is True
    await engine.dispose()


def test_full_flow():
    asyncio.run(_flow())
