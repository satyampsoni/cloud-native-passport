"use client";
import { browserDriver } from "./browser-driver";
import type { PrintDriver } from "./types";

/** Register additional drivers (ZPL, CUPS, QZ Tray) here. */
export const DRIVERS: Record<string, PrintDriver> = { [browserDriver.id]: browserDriver };
export const DEFAULT_DRIVER = browserDriver;
