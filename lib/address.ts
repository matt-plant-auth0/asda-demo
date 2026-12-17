/** Demo delivery address (hardcoded, fictional). Every customer has this one saved address. */
export const DELIVERY_ADDRESS = {
  label: "Home",
  line1: "10 Demo Street",
  line2: "Farringdon",
  city: "London",
  postcode: "EC1M 4AB",
  country: "United Kingdom",
  phone: "020 7946 0000",
  instructions: "Leave with a neighbour if no answer"
};

export const formatAddress = (a = DELIVERY_ADDRESS) => [a.line1, a.line2, a.city, a.postcode, a.country].filter(Boolean).join(", ");
