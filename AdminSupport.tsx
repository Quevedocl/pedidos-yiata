import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Headphones, MessageSquareReply } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { dateTimeOf } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PanelHeading } from "@/components/app/PanelShell";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function AdminSupport() {
  const utils = trpc.useUtils();
  const support = trpc.admin.support.useQuery(undefined, { refetchInterval: 30_000 });
  const [selected, setSelected] = useState<number | null>(null);
  const [response, setResponse] = useState("");
  const [status, setStatus] = useState<"in_progress" | "resolved">("resolved");

  const ticket = support.data?.find(row => row.ticket.id === selected)?.ticket;

  const respond = trpc.admin.respondTicket.useMutation({
    onSuccess: async () => {
      toast.success("Respuesta enviada al cliente");
      setSelected(null);
      setResponse("");
      await Promise.all([utils.admin.support.invalidate(), utils.admin.metrics.invalidate()]);
    },
    onError: err => toast.error(err.message),
  });

  return (
    <div className="space-y-4">
      <PanelHeading title="Soporte" subtitle="Casos de clientes y comercios" />

      {support.isLoading && <div className="h-40 animate-pulse rounded-2xl bg-muted" />}

      <div className="space-y-2">
        {support.data?.map(({ ticket: item, userName }) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setSelected(item.id);
              setResponse(item.response ?? "");
              setStatus(item.status === "resolved" ? "resolved" : "in_progress");
            }}
            className="flex w-full items-start gap-3 rounded-2xl border border-border bg-card p-3 text-left"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Headphones className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{item.subject}</p>
              <p className="line-clamp-2 text-xs text-muted-foreground">{item.message}</p>
              <p className="text-[10px] text-muted-foreground">
                {userName} · {dateTimeOf(item.createdAt)} {item.priority === "high" ? "· prioridad alta" : ""}
              </p>
            </div>
            <span
              className={cn(
                "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold",
                item.status === "resolved"
                  ? "bg-emerald-100 text-emerald-800"
                  : item.status === "in_progress"
                    ? "bg-sky-100 text-sky-800"
                    : "bg-amber-100 text-amber-900",
              )}
            >
              {item.status === "resolved" ? "Resuelto" : item.status === "in_progress" ? "En revisión" : "Abierto"}
            </span>
          </button>
        ))}
      </div>
      {!support.isLoading && (support.data?.length ?? 0) === 0 && (
        <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">No hay casos de soporte.</p>
      )}

      <Dialog open={selected !== null} onOpenChange={open => !open && setSelected(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{ticket?.subject}</DialogTitle>
          </DialogHeader>
          {ticket && (
            <div className="space-y-3 text-sm">
              <p className="rounded-xl bg-muted p-3 text-xs">{ticket.message}</p>
              <p className="text-[11px] text-muted-foreground">
                Abierto {dateTimeOf(ticket.createdAt)}
                {ticket.orderId ? ` · pedido #${ticket.orderId}` : ""}
              </p>
              <Textarea
                value={response}
                onChange={e => setResponse(e.target.value)}
                placeholder="Respuesta para el cliente"
                className="min-h-24"
              />
              <div className="flex gap-2">
                {(
                  [
                    { key: "in_progress", label: "En revisión" },
                    { key: "resolved", label: "Resuelto" },
                  ] as const
                ).map(option => (
                  <button
                    key={option.key}
                    type="button"
                    onClick={() => setStatus(option.key)}
                    className={
                      status === option.key
                        ? "rounded-full border border-primary bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                        : "rounded-full border border-border px-3 py-1.5 text-xs font-semibold"
                    }
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <Button
                disabled={response.trim().length < 3 || respond.isPending}
                onClick={() => selected && respond.mutate({ id: selected, response: response.trim(), status })}
              >
                {status === "resolved" ? <CheckCircle2 className="size-4" /> : <MessageSquareReply className="size-4" />}
                Enviar respuesta
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
