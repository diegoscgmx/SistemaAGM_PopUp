import { io } from "next/cache";
import { Suspense } from "react";
import { VistaDia } from "../../../admin/(panel)/dias/VistaDia";
import { diaPendienteDemo } from "../datos";

export default function Pagina() {
  return (
    <Suspense fallback={null}>
      <Vista />
    </Suspense>
  );
}

// La vista lee la fecha de hoy: se arma al pedir la página, como en el panel real.
async function Vista() {
  await io();
  return <VistaDia detalle={diaPendienteDemo} />;
}
