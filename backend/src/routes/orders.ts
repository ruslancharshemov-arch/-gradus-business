import { Router } from "express";
import { z } from "zod";
import { pool } from "../db";

export const ordersRouter = Router();

const orderSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(6).max(40),
  email: z.string().trim().email().max(254),
  cityId: z.number().int().positive().optional(),
  comment: z.string().trim().max(2000).optional(),
  items: z.array(z.object({
    productId: z.string().uuid(),
    quantity: z.number().int().min(1).max(999)
  })).min(1).max(100)
});

ordersRouter.post("/", async (req, res, next) => {
  const parsed = orderSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Проверьте имя, телефон, email и состав заявки" });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const ids = parsed.data.items.map((item) => item.productId);
    const products = await client.query(
      `SELECT id, article, name, price FROM products
       WHERE id = ANY($1::uuid[]) AND is_published = TRUE AND deleted_at IS NULL
       FOR SHARE`, [ids]
    );
    const byId = new Map(products.rows.map((p) => [p.id, p]));
    if (byId.size !== new Set(ids).size) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Один или несколько товаров больше недоступны" });
    }
    const lines = parsed.data.items.map((item) => {
      const product = byId.get(item.productId)!;
      const unitPrice = Number(product.price);
      return { productId: product.id, article: product.article, name: product.name,
        unitPrice, quantity: item.quantity, lineTotal: unitPrice * item.quantity };
    });
    const total = lines.reduce((sum, line) => sum + line.lineTotal, 0);
    const order = await client.query(
      `INSERT INTO orders (city_id, customer_name, phone, email, comment, total_amount)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, order_number, total_amount, created_at`,
      [parsed.data.cityId ?? null, parsed.data.customerName, parsed.data.phone,
       parsed.data.email, parsed.data.comment ?? null, total]
    );
    for (const line of lines) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, article_snapshot, name_snapshot, unit_price, quantity, line_total)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [order.rows[0].id, line.productId, line.article, line.name, line.unitPrice, line.quantity, line.lineTotal]
      );
    }
    await client.query("COMMIT");
    res.status(201).json({ order: order.rows[0], message: "Заявка принята. Менеджер свяжется с вами." });
  } catch (error) {
    await client.query("ROLLBACK");
    next(error);
  } finally { client.release(); }
});
