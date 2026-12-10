import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/programas")({
  component: ProgramasLayout,
});

function ProgramasLayout() {
  return <Outlet />;
}
