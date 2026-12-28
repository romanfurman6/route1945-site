import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import './cargo.css'
import { SHOTS } from './App.jsx'
import { CargoDrop, CargoChain, CargoPile } from './Cargo.jsx'
import ShotsStack from './ShotsStack.jsx'

const V = { A: CargoDrop, B: CargoChain, C: CargoPile, Shots: () => <ShotsStack shots={SHOTS} /> }
function Preview() {
  const [v, set] = useState(V[location.hash.slice(1)] ? location.hash.slice(1) : 'A')
  const S = V[v]
  return <>
    <nav className="pick">{Object.keys(V).map(k => <button key={k} className={k === v ? 'on' : ''} onClick={() => { set(k); scrollTo(0, 0) }}>{k}</button>)}</nav>
    <main key={v}><S /></main>
  </>
}
createRoot(document.getElementById('root')).render(<Preview />)
