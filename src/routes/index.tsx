import { createFileRoute, redirect } from "@tanstack/react-router";

// The simulator is a self-contained page in public/emtforge.html. It is opened
// directly (not framed) so it gets the real screen size and device safe areas.
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ href: "/emtforge.html" });
  },
});
