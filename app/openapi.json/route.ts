/**
 * OpenAPI description of the ASDA Demo API, linked from poppy.json. Personal agents read it to learn what they can call,
 * and send their `Poppy-Session` header only to the operations described here.
 * Operations that work signed out use `security: [{}]` as an alternative; checkout needs the customer's account.
 */
export const dynamic = "force-static";

const origin = "https://asda-demo-one.vercel.app";
const issuer = "https://asda-demo.oktademo.cloud";

const spec = {
  openapi: "3.1.0",
  info: {
    title: "ASDA Demo API",
    version: "1.0.0",
    description: "Browse the ASDA grocery catalogue, build a basket and place an order for the customer. Guests (signed-out agents) can browse and fill a basket; placing an order needs the customer to sign in."
  },
  servers: [{ url: origin }],
  components: {
    securitySchemes: {
      auth0: {
        type: "oauth2",
        description: "Auth0 sign-in for the customer",
        flows: {
          authorizationCode: {
            authorizationUrl: `${issuer}/authorize`,
            tokenUrl: `${issuer}/oauth/token`,
            scopes: {
              "read:products": "Browse the product catalogue",
              "write:basket": "Add items to, and remove items from, the customer's basket",
              "create:orders": "Place an order using the items in the customer's basket"
            }
          }
        }
      }
    }
  },
  paths: {
    "/api/products": {
      get: {
        operationId: "searchProducts",
        summary: "Search the catalogue",
        description: "List ASDA products with prices and Rollback (was) prices. Use it first to find the product_id values needed to fill a basket. Works without signing in. Changes nothing.",
        security: [{}, { auth0: ["read:products"] }],
        parameters: [
          { name: "q", in: "query", required: false, schema: { type: "string" }, description: "Words to match in the product name, e.g. 'milk'" },
          { name: "category", in: "query", required: false, schema: { type: "string" }, description: "Only this category, e.g. Dairy, Fresh, Bakery, Cupboard, Drinks" }
        ],
        responses: { "200": { description: "Matching products" } }
      }
    },
    "/api/basket": {
      get: {
        operationId: "getBasket",
        summary: "Show the basket",
        description: "Show what is in the basket, with line totals, delivery and the overall total. Works without signing in: a guest's basket is kept for the session and moves to the customer's account when they sign in.",
        security: [{}, { auth0: ["write:basket"] }],
        responses: { "200": { description: "The basket" } }
      },
      post: {
        operationId: "addToBasket",
        summary: "Add an item to the basket",
        description: "Add a product to the basket (max 20 of each). Works without signing in. Reversible: items can be removed again.",
        security: [{}, { auth0: ["write:basket"] }],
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
        responses: { "200": { description: "The updated basket" }, "404": { description: "Unknown product" } }
      },
      delete: {
        operationId: "removeFromBasket",
        summary: "Remove an item from the basket",
        description: "Remove every unit of one product from the basket. Works without signing in.",
        security: [{}, { auth0: ["write:basket"] }],
        parameters: [{ name: "product_id", in: "query", required: true, schema: { type: "string" }, description: "The product_id to remove" }],
        responses: { "200": { description: "The updated basket" } }
      }
    },
    "/api/orders": {
      post: {
        operationId: "placeOrder",
        summary: "Place an order",
        description: "Place an order for everything in the basket, for the signed-in customer. Use it only after the customer has confirmed the basket and total. It cannot be undone. Requires the customer to sign in; orders over the agent spending limit are refused and must be completed on the website.",
        security: [{ auth0: ["create:orders"] }],
        responses: {
          "200": { description: "Order placed" },
          "401": { description: "The customer must sign in" },
          "403": { description: "Over the agent spending limit" },
          "409": { description: "The basket is empty" }
        }
      }
    }
  }
};

export const GET = () => Response.json(spec, { headers: { "access-control-allow-origin": "*", "cache-control": "max-age=300" } });
