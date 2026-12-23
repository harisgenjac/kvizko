// Kopira tekst tačno onakav kakav jeste (uvlačenja i novi redovi ostaju). Vraća true ako je uspjelo.
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* nema dozvole ili fokusa: probaj stariji način */ }
  return legacyCopy(text);
}

// Clipboard API ne postoji preko http-a (npr. telefon na lokalnoj mreži), pa kopiramo preko skrivenog polja
function legacyCopy(text: string): boolean {
  const previous = document.activeElement as HTMLElement | null;
  const area = document.createElement("textarea");
  area.value = text;
  area.readOnly = true; // da se ne otvori tastatura
  area.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
  document.body.appendChild(area);
  try {
    area.focus({ preventScroll: true });
    area.setSelectionRange(0, text.length);
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    area.remove();
    previous?.focus?.({ preventScroll: true });
  }
}
