import assert from "node:assert/strict";
import test from "node:test";
import { validateShippingAddress } from "./orders.js";

const address = {
  name: "  Alex Customer  ",
  email: "alex@example.com",
  phone: "+1 555 123 4567",
  address: "12 Example Street",
  city: "Example City",
  region: "Example Region",
  postalCode: "12345",
  country: "Example Country",
};

test("keeps older order requests valid when no delivery address is provided", () => {
  assert.deepEqual(validateShippingAddress(undefined), { data: null });
});

test("trims and validates a complete delivery address", () => {
  const result = validateShippingAddress(address);
  assert.equal(result.error, undefined);
  assert.equal(result.data.name, "Alex Customer");
  assert.equal(result.data.address, "12 Example Street");
});

test("rejects incomplete or malformed delivery details", () => {
  assert.match(
    validateShippingAddress({ ...address, email: "invalid" }).error,
    /valid delivery email/i,
  );
  assert.match(
    validateShippingAddress({ ...address, city: " " }).error,
    /delivery city is required/i,
  );
});
