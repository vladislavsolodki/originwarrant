globalThis.labApproval.onChange((approved) => {
  document.querySelector("#approval").textContent = approved
    ? "Approval active"
    : "Approval inactive";
});

document
  .querySelector("#approve")
  .addEventListener("click", () => globalThis.labApproval.set(true));
document
  .querySelector("#revoke")
  .addEventListener("click", () => globalThis.labApproval.set(false));
