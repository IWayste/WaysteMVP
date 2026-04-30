const jobs = [
  {
    time: "8:30 AM",
    sort: "08:30",
    customer: "Avery Johnson",
    service: "AC tune-up",
    address: "88 Lakeview Ct",
    drive: 14,
    price: 169,
  },
  {
    time: "10:30 AM",
    sort: "10:30",
    customer: "Mia Chen",
    service: "Thermostat install",
    address: "490 Pine Hollow Rd",
    drive: 22,
    price: 189,
  },
  {
    time: "2:00 PM",
    sort: "14:00",
    customer: "Carlos Reyes",
    service: "Panel inspection",
    address: "37 Birchstone Ave",
    drive: 19,
    price: 245,
  },
];

const basePrices = {
  "AC tune-up": 169,
  "Capacitor replacement": 185,
  "Thermostat install": 189,
  "Panel inspection": 245,
  "Outlet repair": 155,
};

const urgencyMultipliers = {
  standard: 1,
  "same-day": 1.12,
  emergency: 1.28,
};

const modeMultipliers = {
  conservative: 0.5,
  balanced: 1,
  aggressive: 1.5,
};

const bookingForm = document.querySelector("#bookingForm");
const priceEstimate = document.querySelector("#priceEstimate");
const priceReason = document.querySelector("#priceReason");
const priceBreakdown = document.querySelector("#priceBreakdown");
const jobList = document.querySelector("#jobList");
const routeList = document.querySelector("#routeList");
const jobCount = document.querySelector("#jobCount");
const routeMiles = document.querySelector("#routeMiles");
const delayButton = document.querySelector("#delayButton");
const smsPreview = document.querySelector("#smsPreview");
const smsStatus = document.querySelector("#smsStatus");
const capacitySlider = document.querySelector("#capacitySlider");
const capacityValue = document.querySelector("#capacityValue");
const pricingMode = document.querySelector("#pricingMode");
const heroNextJob = document.querySelector("#heroNextJob");
const heroNextMeta = document.querySelector("#heroNextMeta");
const heroCalendarNote = document.querySelector("#heroCalendarNote");

function formatMoney(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

function toDisplayTime(value) {
  const [hour, minute] = value.split(":").map(Number);
  const suffix = hour >= 12 ? "PM" : "AM";
  const normalizedHour = hour % 12 || 12;
  return `${normalizedHour}:${String(minute).padStart(2, "0")} ${suffix}`;
}

function addMinutes(time, minutesToAdd) {
  const [hour, minute] = time.split(":").map(Number);
  const date = new Date(2026, 0, 1, hour, minute + minutesToAdd);
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function arrivalWindow(time, delayMinutes) {
  const start = addMinutes(time, delayMinutes);
  const end = addMinutes(time, delayMinutes + 30);
  return `${toDisplayTime(start)}-${toDisplayTime(end)}`;
}

function calculatePrice() {
  const data = new FormData(bookingForm);
  const serviceType = data.get("serviceType");
  const urgency = data.get("urgency");
  const capacity = Number(capacitySlider.value);
  const mode = pricingMode.value;
  const base = basePrices[serviceType] || 175;
  const urgencyLift = base * (urgencyMultipliers[urgency] - 1);
  const capacityLift = Math.max(0, capacity - 60) * modeMultipliers[mode] * 0.85;
  const routeFee = data.get("timeSlot") === "16:00" ? 18 : 0;
  const total = Math.round(base + urgencyLift + capacityLift + routeFee);

  priceEstimate.textContent = formatMoney(total);
  priceReason.textContent =
    capacity >= 80
      ? "High-demand slot + busy calendar"
      : urgency === "emergency"
        ? "Emergency request premium"
        : "Availability-adjusted recommendation";

  priceBreakdown.innerHTML = [
    ["Base service", formatMoney(base)],
    ["Urgency adjustment", formatMoney(urgencyLift)],
    ["Capacity adjustment", formatMoney(capacityLift)],
    ["Route/late-day fee", formatMoney(routeFee)],
  ]
    .map(([label, value]) => `<div><span>${label}</span><strong>${value}</strong></div>`)
    .join("");

  return total;
}

function renderJobs() {
  const sorted = [...jobs].sort((a, b) => a.sort.localeCompare(b.sort));
  jobList.innerHTML = sorted
    .map(
      (job) => `
        <article class="job-card">
          <div class="job-time">${job.time}</div>
          <div>
            <strong>${job.service}</strong>
            <span>${job.customer} · ${job.address}</span>
          </div>
          <div class="job-price">${formatMoney(job.price)}</div>
        </article>
      `,
    )
    .join("");

  routeList.innerHTML = sorted
    .map(
      (job) =>
        `<li><strong>${job.address}</strong> · ${job.drive} min drive · ${job.service}</li>`,
    )
    .join("");

  const totalMiles = Math.round(sorted.reduce((sum, job) => sum + job.drive * 0.82, 0));
  jobCount.textContent = `${jobs.length} jobs`;
  routeMiles.textContent = `${totalMiles} mi`;
  heroCalendarNote.textContent = `${jobs.length} jobs scheduled today`;

  const nextJob = sorted[2] || sorted[0];
  if (nextJob) {
    heroNextJob.textContent = nextJob.service;
    heroNextMeta.textContent = `${nextJob.time} · ${nextJob.drive} min drive`;
  }
}

function addBooking(event) {
  event.preventDefault();
  const data = new FormData(bookingForm);
  const price = calculatePrice();
  const newJob = {
    time: toDisplayTime(data.get("timeSlot")),
    sort: data.get("timeSlot"),
    customer: data.get("customerName"),
    service: data.get("serviceType"),
    address: data.get("address"),
    drive: data.get("timeSlot") === "12:30" ? 18 : 24,
    price,
  };

  const existingIndex = jobs.findIndex(
    (job) => job.customer === newJob.customer && job.sort === newJob.sort,
  );

  if (existingIndex >= 0) {
    jobs[existingIndex] = newJob;
  } else {
    jobs.push(newJob);
  }

  renderJobs();
  updateSmsPreview();
  bookingForm.querySelector("button").textContent = "Calendar updated";
  window.setTimeout(() => {
    bookingForm.querySelector("button").textContent = "Add to calendar";
  }, 1500);
}

function updateSmsPreview() {
  const sorted = [...jobs].sort((a, b) => a.sort.localeCompare(b.sort));
  const next = sorted.find((job) => job.sort >= "12:00") || sorted[sorted.length - 1];
  if (!next) return;

  smsPreview.textContent = `Hi ${next.customer.split(" ")[0]}, your technician is running about 30 minutes behind due to a previous job. Updated arrival window: ${arrivalWindow(next.sort, 30)}.`;
}

function sendDelayText() {
  delayButton.textContent = "Sent";
  smsStatus.textContent = "Delay text logged in the customer timeline.";
  smsPreview.classList.add("sent");
  window.setTimeout(() => {
    delayButton.textContent = "Send";
    smsStatus.textContent = "Ready to notify the next customer.";
    smsPreview.classList.remove("sent");
  }, 2200);
}

bookingForm.addEventListener("input", calculatePrice);
bookingForm.addEventListener("submit", addBooking);
capacitySlider.addEventListener("input", () => {
  capacityValue.textContent = `${capacitySlider.value}%`;
  calculatePrice();
});
pricingMode.addEventListener("input", calculatePrice);
delayButton.addEventListener("click", sendDelayText);

calculatePrice();
renderJobs();
updateSmsPreview();
