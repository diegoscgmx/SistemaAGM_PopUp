import { notFound } from "next/navigation";
import { LoginCaja } from "../../login/LoginCaja";

// Login con vendedores INVENTADOS, solo en desarrollo, para revisar el diseño.
// Escribir un PIN aquí llama al servidor real y fallará: es solo para mirar.
export default function DemoLogin() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <LoginCaja
      errorCarga={null}
      vendedores={[
        { id: "00000000-0000-4000-8000-000000000001", nombre: "Ana López" },
        { id: "00000000-0000-4000-8000-000000000002", nombre: "Diego Silva" },
        { id: "00000000-0000-4000-8000-000000000003", nombre: "María José Rivas" },
      ]}
    />
  );
}
