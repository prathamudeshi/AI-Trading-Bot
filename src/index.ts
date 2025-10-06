import { logger } from "@src/logger";
import { config } from "@src/config";

logger.info(
  { model: config.GEMINI_MODEL },
  "Project initialized. Use scripts to run MCP or bridge."
);


