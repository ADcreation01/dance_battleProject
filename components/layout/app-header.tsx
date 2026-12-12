import { Brand } from "./brand";
import { HeaderActions } from "./header-actions";
import { RoleSwitcher } from "./role-switcher";
import { ViewToggle } from "./view-toggle";

/** Top bar for logged-in screens: brand, role pill, account on wide screens, notifications. */
export function AppHeader() {
  return (
    <header
      data-app-header
      className="flex items-center gap-2 px-4.5 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-1 wide:lg:px-10"
    >
      <Brand href="/dancer" />
      <span className="flex-1" />
      <ViewToggle />
      <RoleSwitcher />
      <HeaderActions />
    </header>
  );
}
