/// <reference types="bun-types" />

import { test, expect } from "bun:test";
import { str, isString, bool } from "./str";

test("str returns string input as-is", () => {
  expect(str("hello", "default")).toBe("hello");
});

test("str returns empty string when input is empty string (empty string IS a string)", () => {
  expect(str("", "default")).toBe("");
});

test("str returns default for undefined", () => {
  expect(str(undefined, "default")).toBe("default");
});

test("str returns default for null", () => {
  expect(str(null, "default")).toBe("default");
});

test("str returns default for number", () => {
  expect(str(42, "default")).toBe("default");
});

test("str returns default for object", () => {
  expect(str({ foo: "bar" }, "default")).toBe("default");
});

test("isString returns true for string input (including empty string)", () => {
  expect(isString("hello")).toBe(true);
  expect(isString("")).toBe(true);
});

test("isString returns false for non-string input", () => {
  expect(isString(42)).toBe(false);
  expect(isString(null)).toBe(false);
  expect(isString(undefined)).toBe(false);
  expect(isString({ foo: "bar" })).toBe(false);
  expect(isString([])).toBe(false);
});

test("bool returns true for truthy input", () => {
  expect(bool("hello")).toBe(true);
  expect(bool(1)).toBe(true);
  expect(bool(-1)).toBe(true);
  expect(bool({})).toBe(true);
  expect(bool([])).toBe(true);
});

test("bool returns false for falsy input", () => {
  expect(bool(undefined)).toBe(false);
  expect(bool(null)).toBe(false);
  expect(bool(0)).toBe(false);
  expect(bool("")).toBe(false);
});
