document.querySelector("#increment").addEventListener("click", async () => {
  const changed = await globalThis.labCounter.increment();
  document.querySelector("#outcome").textContent = changed
    ? "Counter incremented"
    : "Approval required";
});
