// Izvršava se u izolovanom iframeu (učitava se kao tekst). Pokreće posao u workeru,
// prosljeđuje ispis i prekida worker ako traje predugo.
function superviseRun(worker, job, send, timeoutMs) {
  let timer;
  let started = false;
  let ended = false;
  const end = (message) => {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    worker.terminate();
    send(message);
  };
  worker.onmessage = ({ data }) => {
    if (ended) return;
    if (data.kind === "done") return end(data);
    if (data.kind !== "ready") return send(data);
    if (started) return;
    started = true;
    timer = setTimeout(() => end({ kind: "timeout", text: "Prekinuto: kod se izvršava predugo" }), timeoutMs);
    worker.postMessage(job);
  };
  worker.onerror = (e) => end({ kind: "failed", text: e.message || "Pokretanje nije uspjelo" });
}
