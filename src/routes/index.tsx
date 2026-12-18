import { createFileRoute, useRouter } from "@tanstack/react-router";
import { createIsomorphicFn, useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import {
	addTodo,
	deleteTodo,
	getTodos,
	toggleTodo,
	updateTodoTitle,
} from "#/server/todos";

type Filter = "all" | "active" | "done";

const log = createIsomorphicFn()
	.server((msg: string) => console.log(`[server] ${msg}`))
	.client((msg: string) => console.log(`[browser] ${msg}`));

export const Route = createFileRoute("/")({
	loader: () => {
		log("loading todos");
		return getTodos();
	},
	component: TodosPage,
});

function TodosPage() {
	const todos = Route.useLoaderData();
	const router = useRouter();

	const runAdd = useServerFn(addTodo);
	const runToggle = useServerFn(toggleTodo);
	const runUpdate = useServerFn(updateTodoTitle);
	const runDelete = useServerFn(deleteTodo);

	const [title, setTitle] = useState("");
	const [filter, setFilter] = useState<Filter>("all");
	const [error, setError] = useState<string | null>(null);
	const [isAdding, setIsAdding] = useState(false);
	const [busyId, setBusyId] = useState<number | null>(null);
	const [editingId, setEditingId] = useState<number | null>(null);
	const [editingTitle, setEditingTitle] = useState("");

	const filteredTodos = todos.filter((t) => {
		if (filter === "active") return !t.completed;
		if (filter === "done") return t.completed;
		return true;
	});

	async function handleAdd(e: React.FormEvent) {
		e.preventDefault();
		const trimmed = title.trim();
		if (!trimmed) {
			setError("Silakan isi catatan hutang terlebih dahulu.");
			return;
		}

		setError(null);
		setIsAdding(true);
		try {
			await runAdd({ data: { title: trimmed } });
			setTitle("");
			await router.invalidate();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Gagal menambah catatan");
		} finally {
			setIsAdding(false);
		}
	}

	async function handleToggle(id: number, completed: boolean) {
		setBusyId(id);
		setError(null);
		try {
			await runToggle({ data: { id, completed: !completed } });
			await router.invalidate();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Gagal memperbarui catatan");
		} finally {
			setBusyId(null);
		}
	}

	function startEdit(id: number, currentTitle: string) {
		setEditingId(id);
		setEditingTitle(currentTitle);
		setError(null);
	}

	async function handleSaveEdit(id: number) {
		const trimmed = editingTitle.trim();
		if (!trimmed) {
			setError("Catatan tidak boleh kosong.");
			return;
		}

		setBusyId(id);
		setError(null);
		try {
			await runUpdate({ data: { id, title: trimmed } });
			setEditingId(null);
			setEditingTitle("");
			await router.invalidate();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Gagal mengubah catatan");
		} finally {
			setBusyId(null);
		}
	}

	async function handleDelete(id: number) {
		setBusyId(id);
		setError(null);
		try {
			await runDelete({ data: { id } });
			if (editingId === id) {
				setEditingId(null);
			}
			await router.invalidate();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Gagal menghapus catatan");
		} finally {
			setBusyId(null);
		}
	}

	return (
		<main className="min-h-screen bg-slate-50 px-6 py-10 text-slate-900">
			<div className="max-w-xl">
				<section>
					<header className="mb-5">
						<h1 className="text-2xl font-bold tracking-tight text-slate-900">
							Manajemen Hutang
						</h1>
						<p className="mt-1 text-sm text-slate-500">
							Catatan hutang & pelunasan
						</p>
					</header>

					<form onSubmit={handleAdd} className="flex gap-2">
						<input
							type="text"
							value={title}
							onChange={(e) => setTitle(e.target.value)}
							placeholder="Catat hutang atau cicilan..."
							disabled={isAdding}
							className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none disabled:opacity-60"
						/>
						<button
							type="submit"
							disabled={isAdding}
							className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
						>
							{isAdding ? "Menyimpan..." : "Tambah"}
						</button>
					</form>

					{error && (
						<p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600">
							{error}
						</p>
					)}

					<div className="mt-5 flex items-center gap-1 border-b border-slate-100 pb-3">
						{(
							[
								{ key: "all", label: "Semua" },
								{ key: "active", label: "Belum Lunas" },
								{ key: "done", label: "Lunas" },
							] as const
						).map(({ key, label }) => (
							<button
								key={key}
								type="button"
								onClick={() => setFilter(key)}
								className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
									filter === key
										? "bg-slate-900 text-white"
										: "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
								}`}
							>
								{label}
							</button>
						))}
					</div>

					{filteredTodos.length > 0 && (
						<ul className="mt-3 divide-y divide-slate-100">
							{filteredTodos.map((todo) => {
								const isBusy = busyId === todo.id;
								const isEditing = editingId === todo.id;

								return (
									<li
										key={todo.id}
										className="flex items-center justify-between gap-3 py-3"
									>
										<div className="flex min-w-0 flex-1 items-center gap-3">
											<button
												type="button"
												aria-label={
													todo.completed
														? "Tandai belum selesai"
														: "Tandai selesai"
												}
												disabled={isBusy}
												onClick={() => handleToggle(todo.id, todo.completed)}
												className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-xs transition ${
													todo.completed
														? "border-emerald-600 bg-emerald-600 text-white"
														: "border-slate-300 bg-white hover:border-slate-500"
												} disabled:opacity-50`}
											>
												{todo.completed ? "✓" : ""}
											</button>

											{isEditing ? (
												<form
													onSubmit={(e) => {
														e.preventDefault();
														handleSaveEdit(todo.id);
													}}
													className="flex flex-1 items-center gap-2"
												>
													<input
														type="text"
														value={editingTitle}
														onChange={(e) => setEditingTitle(e.target.value)}
														disabled={isBusy}
														className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1 text-sm focus:border-slate-900 focus:outline-none"
													/>
													<button
														type="submit"
														disabled={isBusy}
														className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800"
													>
														Simpan
													</button>
													<button
														type="button"
														onClick={() => setEditingId(null)}
														className="rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-100"
													>
														Batal
													</button>
												</form>
											) : (
												<span
													className={`truncate text-sm ${
														todo.completed
															? "text-slate-400 line-through"
															: "text-slate-800"
													}`}
												>
													{todo.title}
												</span>
											)}
										</div>

										{!isEditing && (
											<div className="flex shrink-0 items-center gap-1">
												<button
													type="button"
													disabled={isBusy}
													onClick={() => startEdit(todo.id, todo.title)}
													className="rounded-lg px-2 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
												>
													Ubah
												</button>
												<button
													type="button"
													disabled={isBusy}
													onClick={() => handleDelete(todo.id)}
													className="rounded-lg px-2 py-1 text-xs font-medium text-rose-500 transition hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
												>
													Hapus
												</button>
											</div>
										)}
									</li>
								);
							})}
						</ul>
					)}
				</section>
			</div>
		</main>
	);
}
