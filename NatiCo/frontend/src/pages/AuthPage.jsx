import { useEffect, useState } from 'react'
import { wakeServer } from '../api/authApi'
import { PiggyBank, Ticket, Landmark } from 'lucide-react'
import LogoSlot from '../components/common/LogoSlot'
import IslandCard from '../components/common/IslandCard'
import Footer from '../components/common/Footer'
import { Segmented } from '../components/common/Field'
import LoginForm from '../components/auth/LoginForm'
import SocioRegisterForm from '../components/auth/SocioRegisterForm'
import RecoverPasswordModal from '../components/auth/RecoverPasswordModal'

export default function AuthPage() {
  const [mode, setMode] = useState('login')
  const [recover, setRecover] = useState(false)

  // Al abrir la página se "despierta" el servidor para que el login no espere
  useEffect(() => { wakeServer() }, [])

  return (
    <div className="nt-shell nt-shell--auth">
      <div className="nt-auth-grid">
        <div className="nt-hero">
          {/* ↓ ESPACIO PARA EL LOGO (ver components/common/LogoSlot.jsx) */}
          <LogoSlot size={88} />
          <h1>NatiCo</h1>
          <p>Tu natillera, clara y al día: ahorros, préstamos, rifas y pollas en un solo lugar.</p>
          <div className="nt-stack" style={{ gap: 12 }}>
            <div className="nt-feature"><span className="nt-island__icon"><PiggyBank size={17} /></span>Ahorro neto y ranking en tiempo real</div>
            <div className="nt-feature"><span className="nt-island__icon"><Landmark size={17} /></span>Préstamos con interés y amortización a capital</div>
            <div className="nt-feature"><span className="nt-island__icon"><Ticket size={17} /></span>Rifas y pollas con premio directo a tus ahorros</div>
          </div>
        </div>

        <IslandCard style={{ padding: 28 }}>
          <div className="nt-row nt-row--between" style={{ marginBottom: 22 }}>
            <h2 style={{ fontSize: '1.4rem' }}>{mode === 'login' ? 'Bienvenido' : 'Únete a tu natillera'}</h2>
            <Segmented
              value={mode}
              onChange={setMode}
              options={[{ value: 'login', label: 'Ingresar' }, { value: 'register', label: 'Registro' }]}
            />
          </div>
          {mode === 'login' ? <LoginForm onRecover={() => setRecover(true)} /> : <SocioRegisterForm />}
        </IslandCard>
      </div>
      <Footer />
      <RecoverPasswordModal open={recover} onClose={() => setRecover(false)} />
    </div>
  )
}