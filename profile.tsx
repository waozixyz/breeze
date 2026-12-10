// The shared Entity account tab.

import { AccountSection } from "waozi/entity/profile";

export function Profile(props: { locale: () => number }) {
  return (
    <section className="breeze-panel">
      <AccountSection locale={props.locale} />
    </section>
  );
}
