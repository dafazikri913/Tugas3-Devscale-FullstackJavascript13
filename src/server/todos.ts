import { createServerFn } from "@tanstack/react-start";
import { desc, eq } from "drizzle-orm";

import { db } from "#/db/index";
import { todos } from "#/db/schema";

export const getTodos = createServerFn({ method: "GET" }).handler(async () => {
	return db.select().from(todos).orderBy(desc(todos.id));
});

export const addTodo = createServerFn({ method: "POST" })
	.validator((data: { title: string }) => {
		const title = data.title.trim();
		if (!title) {
			throw new Error("Title is required");
		}
		return { title };
	})
	.handler(async ({ data }) => {
		const [created] = await db
			.insert(todos)
			.values({ title: data.title })
			.returning();
		return created;
	});

export const toggleTodo = createServerFn({ method: "POST" })
	.validator((data: { id: number; completed: boolean }) => {
		if (!Number.isInteger(data.id) || data.id <= 0) {
			throw new Error("Invalid todo id");
		}
		return { id: data.id, completed: Boolean(data.completed) };
	})
	.handler(async ({ data }) => {
		const [updated] = await db
			.update(todos)
			.set({ completed: data.completed })
			.where(eq(todos.id, data.id))
			.returning();
		return updated;
	});

export const updateTodoTitle = createServerFn({ method: "POST" })
	.validator((data: { id: number; title: string }) => {
		const title = data.title.trim();
		if (!Number.isInteger(data.id) || data.id <= 0) {
			throw new Error("Invalid todo id");
		}
		if (!title) {
			throw new Error("Title is required");
		}
		return { id: data.id, title };
	})
	.handler(async ({ data }) => {
		const [updated] = await db
			.update(todos)
			.set({ title: data.title })
			.where(eq(todos.id, data.id))
			.returning();
		return updated;
	});

export const deleteTodo = createServerFn({ method: "POST" })
	.validator((data: { id: number }) => {
		if (!Number.isInteger(data.id) || data.id <= 0) {
			throw new Error("Invalid todo id");
		}
		return { id: data.id };
	})
	.handler(async ({ data }) => {
		await db.delete(todos).where(eq(todos.id, data.id));
		return { deletedId: data.id };
	});
