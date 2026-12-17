'use client';

import { RouteError } from '../../components/ui/route-error';

export default function AuthenticationError({ reset }: { reset: () => void }) {
  return <RouteError retry={reset} />;
}
