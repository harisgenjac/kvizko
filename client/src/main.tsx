import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { UserProvider } from "./context/UserContext";
import { SettingsProvider } from "./context/SettingsContext";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <SettingsProvider>
        <UserProvider>
          <App />
        </UserProvider>
      </SettingsProvider>
    </BrowserRouter>
  </StrictMode>
);

// Service worker (potreban za instalaciju kao aplikacija). Radi samo na "sigurnoj" adresi.
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((err) => console.warn("SW nije registrovan:", err));
  });
}

// Chrome javi da se aplikacija može instalirati; spremimo događaj za dugme u Postavkama
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  (window as unknown as { __kvizkoInstall?: Event }).__kvizkoInstall = e;
  window.dispatchEvent(new Event("kvizko-installable"));
});
