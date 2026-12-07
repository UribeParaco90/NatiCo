-- ============================================================
-- NatiCo · Esquema completo para Neon PostgreSQL 16
-- Ejecutar en Neon > SQL Editor (una sola vez).
-- ============================================================

CREATE TYPE user_role AS ENUM ('superadmin', 'admin', 'socio');
CREATE TYPE saving_movement_type AS ENUM ('abono', 'descuento', 'premio');
CREATE TYPE payment_method_type AS ENUM ('efectivo', 'transferencia');
CREATE TYPE loan_status AS ENUM ('activo', 'pagado', 'mora');
CREATE TYPE event_type_enum AS ENUM ('general', 'rifa', 'polla');

CREATE TABLE users (
    id                      SERIAL PRIMARY KEY,
    role                    user_role NOT NULL,
    username                VARCHAR(50) NOT NULL UNIQUE,
    full_name               VARCHAR(150) NOT NULL,
    cedula                  VARCHAR(20) NOT NULL UNIQUE,
    fecha_nacimiento        DATE NOT NULL,
    fecha_expedicion_cedula DATE NOT NULL,
    email                   VARCHAR(150) NOT NULL UNIQUE,
    whatsapp                VARCHAR(20) NOT NULL,
    banco                   VARCHAR(80),
    numero_cuenta_bancaria  VARCHAR(40),
    password_hash           TEXT NOT NULL,
    is_active               BOOLEAN NOT NULL DEFAULT TRUE,
    created_by              INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE natilleras (
    id            SERIAL PRIMARY KEY,
    name          VARCHAR(150) NOT NULL,
    description   TEXT,
    join_code     VARCHAR(24) NOT NULL UNIQUE,
    join_deadline TIMESTAMPTZ,
    admin_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    start_date    DATE NOT NULL,
    end_date      DATE,
    is_active     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE natillera_members (
    id            SERIAL PRIMARY KEY,
    natillera_id  INTEGER NOT NULL REFERENCES natilleras(id) ON DELETE CASCADE,
    socio_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    joined_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (natillera_id, socio_id)
);

CREATE TABLE savings_movements (
    id             SERIAL PRIMARY KEY,
    natillera_id   INTEGER NOT NULL REFERENCES natilleras(id) ON DELETE CASCADE,
    socio_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    movement_type  saving_movement_type NOT NULL,
    amount         NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
    occurred_at    TIMESTAMPTZ NOT NULL,
    payment_method payment_method_type,
    reason         TEXT,
    notes          TEXT,
    recorded_by    INTEGER NOT NULL REFERENCES users(id),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_abono_payment_method CHECK (
        movement_type <> 'abono' OR payment_method IS NOT NULL
    ),
    CONSTRAINT chk_descuento_reason_required CHECK (
        movement_type <> 'descuento' OR (reason IS NOT NULL AND LENGTH(TRIM(reason)) >= 5)
    )
);

CREATE TABLE loans (
    id                    SERIAL PRIMARY KEY,
    natillera_id          INTEGER NOT NULL REFERENCES natilleras(id) ON DELETE CASCADE,
    socio_id              INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    principal_amount      NUMERIC(14, 2) NOT NULL CHECK (principal_amount > 0),
    interest_rate_percent NUMERIC(5, 2) NOT NULL CHECK (interest_rate_percent >= 0),
    term_months           INTEGER NOT NULL DEFAULT 1 CHECK (term_months >= 1),
    remaining_principal   NUMERIC(14, 2) NOT NULL CHECK (remaining_principal >= 0),
    total_interest_paid   NUMERIC(14, 2) NOT NULL DEFAULT 0,
    status                loan_status NOT NULL DEFAULT 'activo',
    disbursed_at          DATE NOT NULL DEFAULT CURRENT_DATE,
    approved_by           INTEGER REFERENCES users(id),
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE loan_payments (
    id                SERIAL PRIMARY KEY,
    loan_id           INTEGER NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
    payment_amount    NUMERIC(14, 2) NOT NULL CHECK (payment_amount > 0),
    interest_covered  NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (interest_covered >= 0),
    principal_covered NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (principal_covered >= 0),
    balance_after     NUMERIC(14, 2) NOT NULL CHECK (balance_after >= 0),
    payment_date      DATE NOT NULL DEFAULT CURRENT_DATE,
    recorded_by       INTEGER REFERENCES users(id),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE events (
    id                   SERIAL PRIMARY KEY,
    natillera_id         INTEGER NOT NULL REFERENCES natilleras(id) ON DELETE CASCADE,
    event_type           event_type_enum NOT NULL DEFAULT 'general',
    title                VARCHAR(150) NOT NULL,
    description          TEXT,
    event_date           DATE NOT NULL,
    location             VARCHAR(150),
    ticket_price         NUMERIC(14, 2) DEFAULT 0 CHECK (ticket_price >= 0),
    prize_amount         NUMERIC(14, 2) DEFAULT 0 CHECK (prize_amount >= 0),
    winning_number       VARCHAR(20),
    winner_socio_id      INTEGER REFERENCES users(id) ON DELETE SET NULL,
    won_at               TIMESTAMPTZ,
    uses_natillera_fund  BOOLEAN NOT NULL DEFAULT FALSE,
    natillera_investment NUMERIC(14, 2) DEFAULT NULL CHECK (natillera_investment IS NULL OR natillera_investment >= 0),
    created_by           INTEGER NOT NULL REFERENCES users(id),
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE event_entries (
    id                     SERIAL PRIMARY KEY,
    event_id               INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    socio_id               INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assigned_number        VARCHAR(20) NOT NULL,
    amount_due             NUMERIC(14, 2) NOT NULL CHECK (amount_due >= 0),
    is_paid                BOOLEAN NOT NULL DEFAULT FALSE,
    paid_at                TIMESTAMPTZ,
    prize_added_to_savings BOOLEAN NOT NULL DEFAULT FALSE,
    created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (event_id, assigned_number)
);

-- Índices de apoyo para las consultas más frecuentes
CREATE INDEX idx_members_socio       ON natillera_members (socio_id);
CREATE INDEX idx_savings_natillera   ON savings_movements (natillera_id, socio_id);
CREATE INDEX idx_savings_socio       ON savings_movements (socio_id, occurred_at DESC);
CREATE INDEX idx_loans_natillera     ON loans (natillera_id, socio_id);
CREATE INDEX idx_loan_payments_loan  ON loan_payments (loan_id);
CREATE INDEX idx_events_natillera    ON events (natillera_id, event_date DESC);
CREATE INDEX idx_entries_socio       ON event_entries (socio_id);
