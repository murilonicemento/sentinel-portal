import { setupServer } from "msw/node";
import { contractHandlers } from "./contracts";

export const server = setupServer(...contractHandlers());
