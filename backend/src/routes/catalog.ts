import { Router } from "express";
import { z } from "zod";
import { pool } from "../db";

export const catalogRouter = Router();

const querySchema = z.object({
  q: z.string().trim().max(120).optional(),
  category: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(24),
  sort: z.enum(["newest", "price_asc", "price_desc", "name"]).default("newest")
});

catalogRouter.get("/categories", async (_req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, parent_id, name, slug, description
       FROM categories WHERE is_active = TRUE
       ORDER BY parent_id NULLS FIRST, sort_order, name`
    );
    res.json({ items: result.rows });
  } catch (error) { next(error); }
});

catalogRouter.get("/products", async (req, res, next) => {
  try {
    const parsed = querySchema.safeParse(req.query);
    if (!parsed.success) return res.status(400).json({ error: "Некорректные параметры поиска" });
    const { q, category, page, limit, sort } = parsed.data;
    const values: unknown[] = [];
    const conditions = ["p.is_published = TRUE", "p.deleted_at IS NULL"];
    if (q) {
      values.push(`%${q.replace(/[\\%_]/g, "\\$&")}%`);
      const idx = values.length;
      conditions.push(`(p.name ILIKE $${idx} ESCAPE '\\\\' OR p.article ILIKE $${idx} ESCAPE '\\\\')`);
    }
    if (category) {
      values.push(category);
      conditions.push(`EXISTS (
        SELECT 1 FROM product_categories pc
        JOIN categories c ON c.id = pc.category_id
        WHERE pc.product_id = p.id AND c.slug = $${values.length} AND c.is_active = TRUE
      )`);
    }
    const orderBy = {
      newest: "p.created_at DESC",
      price_asc: "p.price ASC, p.name ASC",
      price_desc: "p.price DESC, p.name ASC",
      name: "p.name ASC"
    }[sort];
    const where = conditions.join(" AND ");
    const count = await pool.query(`SELECT count(*)::int AS total FROM products p WHERE ${where}`, values);
    values.push(limit, (page - 1) * limit);
    const result = await pool.query(
      `SELECT p.id, p.article, p.slug, p.name, p.short_description, p.advantages,
              p.price, p.currency, p.availability_status, p.specifications,
              m.name AS manufacturer, m.country_of_origin,
              (SELECT pi.storage_key FROM product_images pi
               WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order LIMIT 1) AS image
       FROM products p
       LEFT JOIN manufacturers m ON m.id = p.manufacturer_id
       WHERE ${where}
       ORDER BY ${orderBy}
       LIMIT $${values.length - 1} OFFSET $${values.length}`,
      values
    );
    res.json({ items: result.rows, pagination: { page, limit, total: count.rows[0].total, pages: Math.ceil(count.rows[0].total / limit) } });
  } catch (error) { next(error); }
});

catalogRouter.get("/products/:slug", async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT p.id, p.article, p.slug, p.name, p.short_description, p.description,
              p.advantages, p.price, p.currency, p.availability_status, p.specifications,
              m.name AS manufacturer, m.country_of_origin,
              COALESCE(json_agg(json_build_object('key', pi.storage_key, 'alt', pi.alt_text)
                ORDER BY pi.is_primary DESC, pi.sort_order) FILTER (WHERE pi.id IS NOT NULL), '[]') AS images
       FROM products p
       LEFT JOIN manufacturers m ON m.id = p.manufacturer_id
       LEFT JOIN product_images pi ON pi.product_id = p.id
       WHERE p.slug = $1 AND p.is_published = TRUE AND p.deleted_at IS NULL
       GROUP BY p.id, m.name, m.country_of_origin LIMIT 1`,
      [req.params.slug]
    );
    if (!result.rowCount) return res.status(404).json({ error: "Товар не найден" });
    res.json({ item: result.rows[0] });
  } catch (error) { next(error); }
});
