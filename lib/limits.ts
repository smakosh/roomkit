// What one home can hold. The studio stops here, and the server refuses more.
export const LIMITS = {
  floors: 12,
  rooms: 60,
  products: 30,
  copies: 40,
  pieces: 160,
}

// Each price is a call to IKEA, and a request on the server may make 50 of them.
export const PRICES_AT_ONCE = 40
