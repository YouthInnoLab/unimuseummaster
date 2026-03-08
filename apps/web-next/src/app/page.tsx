import { AssistantPage } from "@/components/assistant-page";
import { PwaRegister } from "@/components/pwa-register";
import { AppStateProvider } from "@/state/app-state";

export default function Page() {
  return (
    <AppStateProvider>
      <PwaRegister />
      <AssistantPage />
    </AppStateProvider>
  );
}
