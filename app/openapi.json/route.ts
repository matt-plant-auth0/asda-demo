/**
 * OpenAPI description of the ASDA Demo API, linked from poppy.json. Personal agents read it to learn what they can call,
 * and send their `Poppy-Session` header only to the operations described here.
 * Shaped like the reference Poppy store (tarnandtimber.com): a `poppySession` header scheme, a required `Poppy-Version`
 * parameter on every operation, and each operation allowed either with a Session alone (signed out) or Session + OAuth scope.
 */
export const dynamic = "force-static";

const origin = "https://asda-demo-one.vercel.app";
const issuer = "https://asda-demo.oktademo.cloud";

const scopes = {
  "read:products": "Browse ASDA's product catalogue and prices. Read only.",
  "write:basket": "Add items to, and remove items from, your ASDA basket. You can undo it.",
  "create:orders": "Place an ASDA order using the items in your basket. This can't be undone."
};

const versionParam = {
  name: "Poppy-Version",
  in: "header",
  required: true,
  description: "A compatible Poppy 1.x version, such as `1.0`, sent with the `Poppy-Session` header on every request. A request without it, or with a version this API does not serve, is 400 `version_unsupported`.",
  schema: { type: "string", pattern: "^1\\.(0|[1-9][0-9]*)$" },
  example: "1.0"
};

/** Works signed out (Session only); once signed in the access token must carry the scope. */
const publicOp = (scope: string) => [{ poppySession: [] }, { poppySession: [], auth0: [scope] }];
/** Needs the customer's account: a signed-out agent gets 401 with a challenge naming the scope. */
const accountOp = (scope: string) => [{ poppySession: [], auth0: [scope] }];

const problem = { "application/json": { schema: { $ref: "#/components/schemas/Error" } } };
const errors = (signIn = false) => ({
  "400": { description: "Session or version refusal. `version_unsupported`: `Poppy-Version` is missing or not served. `invalid_session`: the `Poppy-Session` header is missing or fails verification; a new Session does not fix it. `session_ended`: start a new Session and retry once.", content: problem },
  ...(signIn ? { "401": { description: "The customer is not signed in. The `WWW-Authenticate` header names the scope to request: sign the customer in with it, then retry.", content: problem } } : {}),
  "403": { description: "The access token lacks the scope (`insufficient_scope`), or the order is over the agent spending limit (`spend_limit_exceeded`).", content: problem }
});

const spec = {
  openapi: "3.1.0",
  info: {
    title: "ASDA Demo API for personal agents",
    version: "1.0.0",
    description: "Browse the ASDA grocery catalogue, build a basket and place an order for the customer. Signed-out agents (guests) can search and fill a basket for their Session; placing an order needs the customer to sign in, and the basket moves to their account."
  },
  servers: [{ url: origin }],
  components: {
    securitySchemes: {
      auth0: {
        type: "oauth2",
        description: "Account access through the ASDA issuer (Poppy 1.0 section 4). Sign the customer in with Direct Sign-In and the scopes the operation needs.",
        flows: {
          authorizationCode: {
            authorizationUrl: `${issuer}/authorize`,
            tokenUrl: `${issuer}/oauth/token`,
            scopes
          }
        }
      },
      poppySession: {
        type: "apiKey",
        in: "header",
        name: "Poppy-Session",
        description: "The Poppy 1.0 Session header (section 5.2): a Session JWT the Personal Agent signs for each request, bound to its method and URL. It travels with `Poppy-Version`. A missing header, or one that fails verification, is 400 `invalid_session`."
      }
    },
    schemas: {
      Error: {
        type: "object",
        properties: { error: { type: "string" }, error_description: { type: "string" }, message: { type: "string" } },
        required: ["error"]
      },
      BasketLine: {
        type: "object",
        properties: { product_id: { type: "string" }, name: { type: "string" }, qty: { type: "integer" }, total: { type: "number", description: "Line total in GBP" } }
      },
      Basket: {
        type: "object",
        properties: {
          lines: { type: "array", items: { $ref: "#/components/schemas/BasketLine" } },
          subtotal: { type: "number" },
          delivery: { type: "number" },
          total: { type: "number", description: "Subtotal plus delivery, in GBP" },
          signed_in: { type: "boolean", description: "False while the basket belongs to a signed-out Session; true once it is the customer's account basket" }
        }
      }
    }
  },
  paths: {
    "/api/products": {
      get: {
        operationId: "searchProducts",
        summary: "Search products",
        description: "List ASDA products with prices and Rollback (was) prices. Use it first to find the product_id values needed to fill a basket. Categories: Dairy, Fresh, Bakery, Cupboard, Drinks and Wine. Works without signing in. Changes nothing.",
        tags: ["Catalogue"],
        security: publicOp("read:products"),
        parameters: [
          versionParam,
          { name: "q", in: "query", required: false, schema: { type: "string" }, description: "Words to match in the product name, e.g. 'milk'" },
          { name: "category", in: "query", required: false, schema: { type: "string" }, description: "Only this category, e.g. Dairy, Fresh, Bakery, Cupboard, Drinks, Wine" }
        ],
        responses: { "200": { description: "Matching products" }, ...errors() }
      }
    },
    "/api/basket": {
      get: {
        operationId: "getBasket",
        summary: "Show the basket",
        description: "Show what is in the basket, with line totals, delivery and the overall total. Works without signing in: a signed-out agent's basket is kept for its Session and moves to the customer's account when they sign in.",
        tags: ["Basket"],
        security: publicOp("write:basket"),
        parameters: [versionParam],
        responses: { "200": { description: "The basket", content: { "application/json": { schema: { $ref: "#/components/schemas/Basket" } } } }, ...errors() }
      },
      post: {
        operationId: "addToBasket",
        summary: "Add an item to the basket",
        description: "Add a product to the basket (at most 20 of each). Works without signing in. Every change can be undone with removeFromBasket.",
        tags: ["Basket"],
        security: publicOp("write:basket"),
        parameters: [versionParam],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["product_id"],
                properties: {
                  product_id: { type: "string", description: "The product_id from searchProducts, e.g. p1" },
                  quantity: { type: "integer", minimum: 1, maximum: 20, default: 1 }
                }
              }
            }
          }
        },
        responses: { "200": { description: "The updated basket", content: { "application/json": { schema: { $ref: "#/components/schemas/Basket" } } } }, "404": { description: "Unknown product", content: problem }, ...errors() }
      },
      delete: {
        operationId: "removeFromBasket",
        summary: "Remove an item from the basket",
        description: "Remove every unit of one product from the basket. Works without signing in.",
        tags: ["Basket"],
        security: publicOp("write:basket"),
        parameters: [versionParam, { name: "product_id", in: "query", required: true, schema: { type: "string" }, description: "The product_id to remove" }],
        responses: { "200": { description: "The updated basket", content: { "application/json": { schema: { $ref: "#/components/schemas/Basket" } } } }, ...errors() }
      }
    },
    "/api/orders": {
      post: {
        operationId: "placeOrder",
        summary: "Place an order",
        description: "Place an order for everything in the basket, for the signed-in customer, delivered to their saved address and paid with their saved card. Agents cannot check out as a guest: a signed-out agent gets 401 naming the `create:orders` scope, signs the customer in, then calls again with the same basket. This charges the customer: confirm the basket and total with them first. Orders can't be undone. Orders over the agent spending limit are refused with 403 `spend_limit_exceeded` and must be completed by the customer on the website, where their basket is waiting.",
        tags: ["Orders"],
        security: accountOp("create:orders"),
        parameters: [versionParam],
        responses: {
          "200": { description: "Order placed: its order number, total and who placed it" },
          "409": { description: "The basket is empty", content: problem },
          ...errors(true)
        }
      }
    }
  }
};

export const GET = () => Response.json(spec, { headers: { "access-control-allow-origin": "*", "cache-control": "max-age=300" } });
