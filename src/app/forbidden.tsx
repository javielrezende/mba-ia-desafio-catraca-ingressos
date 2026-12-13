import { AccessDenied } from "@/components/access-denied";

// Renderizado com status 403 sempre que `forbidden()` é chamado.
export default function Forbidden() {
  return <AccessDenied />;
}
