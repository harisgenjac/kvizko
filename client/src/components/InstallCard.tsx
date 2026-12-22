import { useEffect, useState } from "react";
import { Button, Card } from "./ui";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

function getInstallEvent() {
  return (window as unknown as { __kvizkoInstall?: InstallEvent }).__kvizkoInstall;
}

// Pokazuje da li je Kvizko spreman za instalaciju i zašto nije
export function InstallCard() {
  const secure = window.isSecureContext;
  const standalone = matchMedia("(display-mode: standalone)").matches;
  const [swReady, setSwReady] = useState<boolean | null>(null);
  const [canInstall, setCanInstall] = useState(Boolean(getInstallEvent()));

  useEffect(() => {
    if (!("serviceWorker" in navigator)) { setSwReady(false); return; }
    navigator.serviceWorker.getRegistration().then((r) => setSwReady(Boolean(r)));
    const onReady = () => setCanInstall(true);
    window.addEventListener("kvizko-installable", onReady);
    return () => window.removeEventListener("kvizko-installable", onReady);
  }, []);

  async function install() {
    const e = getInstallEvent();
    if (!e) return;
    await e.prompt();
    await e.userChoice;
    setCanInstall(false);
  }

  const Row = ({ ok, children }: { ok: boolean | null; children: React.ReactNode }) => (
    <li className="flex gap-2">
      <span>{ok === null ? "⏳" : ok ? "✅" : "❌"}</span>
      <span>{children}</span>
    </li>
  );

  return (
    <Card>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Instalacija na telefon</p>
      {standalone ? (
        <p className="font-semibold text-emerald-600 dark:text-emerald-400">✅ Kvizko radi kao instalirana aplikacija.</p>
      ) : (
        <>
          <ul className="space-y-1.5 text-sm">
            <Row ok={secure}>
              Adresa je "sigurna" {secure ? "" : `: Chrome ne prihvata ${location.origin}. Provjeri da je u chrome://flags upisano tačno to (s http:// i portom, bez / na kraju) i da si kliknuo Relaunch.`}
            </Row>
            <Row ok={secure ? swReady : false}>Service worker je aktivan</Row>
            <Row ok={canInstall ? true : secure && swReady ? null : false}>
              Chrome nudi instalaciju{secure && swReady && !canInstall ? " (osvježi stranicu ako se ne pojavi; ako je već instalirana, potraži ikonu)" : ""}
            </Row>
          </ul>
          {canInstall && (
            <Button block size="lg" className="mt-3" onClick={install}>📲 Instaliraj Kvizko</Button>
          )}
        </>
      )}
    </Card>
  );
}
