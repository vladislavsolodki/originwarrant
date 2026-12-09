#!/usr/bin/env node
import { command } from "./command.js";

const result = await command(process.argv.slice(2));
process.exitCode = result.exitCode;
process.stdout.write(result.text);
