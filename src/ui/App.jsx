import { SIM_VERSION } from "../sim/version.js";

export default function App() {
  return (
    <main className="page">
      <h1>Baseball GM Sim</h1>
      <p className="tagline">Pre-alpha. Nothing to play yet.</p>
      <p className="version">Sim v{SIM_VERSION}</p>
    </main>
  );
}
