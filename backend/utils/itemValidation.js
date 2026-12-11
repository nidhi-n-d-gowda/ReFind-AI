import { z } from "zod";
import {
  ITEM_CATEGORIES,
  ITEM_STATUSES,
  ITEM_TYPES,
} from "../models/Item.js";

const normalizedEnum = (values, label) =>
  z
    .string({ required_error: `${label} is required` })
    .trim()
    .toLowerCase()
    .refine((val) => values.includes(val), {
      message: `${label} must be one of: ${values.join(", ")}`,
    });

export const createItemSchema = z.object({
  title: z
    .string({ required_error: "Title is required" })
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(120, "Title cannot exceed 120 characters"),
  description: z
    .string({ required_error: "Description is required" })
    .trim()
    .min(5, "Description must be at least 5 characters")
    .max(2000, "Description cannot exceed 2000 characters"),
  category: normalizedEnum(ITEM_CATEGORIES, "Category"),
  location: z
    .string({ required_error: "Location is required" })
    .trim()
    .min(2, "Location must be at least 2 characters")
    .max(150, "Location cannot exceed 150 characters"),
  date: z
    .string({ required_error: "Date is required" })
    .refine((val) => !Number.isNaN(Date.parse(val)), {
      message: "Please provide a valid date (e.g., 2026-12-07)",
    })
    .transform((val) => new Date(val)),
  type: normalizedEnum(ITEM_TYPES, "Type"),
  imageUrl: z
    .string()
    .trim()
    .url("imageUrl must be a valid URL")
    .optional()
    .or(z.literal("")),
});

export const updateItemSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "Title must be at least 3 characters")
      .max(120, "Title cannot exceed 120 characters")
      .optional(),
    description: z
      .string()
      .trim()
      .min(5, "Description must be at least 5 characters")
      .max(2000, "Description cannot exceed 2000 characters")
      .optional(),
    category: normalizedEnum(ITEM_CATEGORIES, "Category").optional(),
    location: z
      .string()
      .trim()
      .min(2, "Location must be at least 2 characters")
      .max(150, "Location cannot exceed 150 characters")
      .optional(),
    date: z
      .string()
      .refine((val) => !Number.isNaN(Date.parse(val)), {
        message: "Please provide a valid date",
      })
      .transform((val) => new Date(val))
      .optional(),
    type: normalizedEnum(ITEM_TYPES, "Type").optional(),
    status: normalizedEnum(ITEM_STATUSES, "Status").optional(),
    imageUrl: z
      .string()
      .trim()
      .url("imageUrl must be a valid URL")
      .optional()
      .or(z.literal("")),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });
