import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/trilhas")({
  beforeLoad: () => {
    throw redirect({ to: "/programas", replace: true });
  },
});
