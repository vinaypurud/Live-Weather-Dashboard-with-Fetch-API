const buttons = {
  monthly: document.getElementById("monthly"),
  yearly: document.getElementById("yearly"),
};
const prices = document.querySelectorAll(".price");
const units = document.querySelectorAll(".unit");

function setPeriod(period) {
  prices.forEach((price) => {
    price.textContent = Number(price.dataset[period]).toLocaleString("en-IN");
  });

  units.forEach((unit) => {
    unit.textContent = period === "monthly" ? "per month" : "per year";
  });

  Object.keys(buttons).forEach((key) => {
    const isActive = key === period;
    buttons[key].classList.toggle("active", isActive);
    buttons[key].setAttribute("aria-pressed", String(isActive));
  });
}

buttons.monthly.addEventListener("click", () => setPeriod("monthly"));
buttons.yearly.addEventListener("click", () => setPeriod("yearly"));

setPeriod("monthly");
