import { useState, useEffect, useRef } from "react";
import { useParams, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { ticketsApi, chatApi, messagesApi } from "../utils/api";
import { Spinner, Badge, ErrorMsg, formatDate, formatDateTime, formatCurrency } from "../components/ui";
import { ArrowLeft, Send, Bot, User, AlertTriangle, CheckCircle, Clock } from "lucide-react";

export default function TicketDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [ticket, setTicket] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);

  useEffect(() => {
    Promise.all([ticketsApi.get(id), messagesApi.list(id)])
      .then(([t, m]) => {
        setTicket(t.data);
        setMessages(m.data);
      })
      .catch(() => setError("Ticket not found or access denied."))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    setInput("");
    setSending(true);
    setError("");

    const tempMsg = {
      id: `temp-${Date.now()}`,
      sender_type: "customer",
      sender_id: user.id,
      content: text,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempMsg]);

    try {
      const { data } = await chatApi.send(id, text);
      const { data: fresh } = await messagesApi.list(id);
      setMessages(fresh);
      const { data: freshTicket } = await ticketsApi.get(id);
      setTicket(freshTicket);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to send message.");
      setMessages((prev) => prev.filter((m) => m.id !== tempMsg.id));
    } finally {
      setSending(false);
    }
  };

  if (loading) return <div className="flex justify-center py-20"><Spinner className="h-8 w-8" /></div>;
  if (error && !ticket) return <div className="max-w-2xl mx-auto mt-10"><ErrorMsg message={error} /></div>;

  const isClosed = ["resolved", "closed"].includes(ticket?.status);

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-4">
        <Link to="/tickets" className="flex items-center gap-1 text-sm text-gray-500 hover:text-blue-600 mb-3">
          <ArrowLeft className="h-4 w-4" /> Back to Tickets
        </Link>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="text-xs text-gray-400 font-mono">#{ticket.id}</span>
              <Badge value={ticket.status} />
              <Badge value={ticket.priority} />
              <Badge value={ticket.category} />
            </div>
            <h1 className="text-xl font-bold text-gray-900">{ticket.subject}</h1>
            <p className="text-sm text-gray-500 mt-0.5">
              Created {formatDate(ticket.created_at)}
              {ticket.order_id && ` · `}
              {ticket.order_id && (
                <Link to={`/orders/${ticket.order_id}`} className="text-blue-600 hover:underline">
                  Order #{ticket.order_id}
                </Link>
              )}
            </p>
          </div>
        </div>
      </div>

      {ticket.status === "escalated" && (
        <div className="flex items-center gap-2 bg-orange-50 border border-orange-200 text-orange-700 rounded-lg px-4 py-3 text-sm mb-4">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          This ticket has been escalated to a human agent and is under review.
        </div>
      )}
      {ticket.status === "resolved" && (
        <div className="flex items-center gap-2 bg-green-50 border border-green-200 text-green-700 rounded-lg px-4 py-3 text-sm mb-4">
          <CheckCircle className="h-4 w-4 shrink-0" />
          This ticket has been resolved.
        </div>
      )}

      <div className="card p-0 overflow-hidden flex flex-col" style={{ height: "60vh" }}>
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 && (
            <div className="flex gap-3">
              <div className="bg-blue-100 rounded-full p-2 h-8 w-8 flex items-center justify-center shrink-0">
                <User className="h-4 w-4 text-blue-600" />
              </div>
              <div className="bg-gray-100 rounded-2xl rounded-tl-sm px-4 py-3 max-w-[80%]">
                <p className="text-sm text-gray-800 whitespace-pre-wrap">{ticket.description}</p>
                <p className="text-xs text-gray-400 mt-1">{formatDateTime(ticket.created_at)}</p>
              </div>
            </div>
          )}

          {messages.map((msg) => {
            const isCustomer = msg.sender_type === "customer";
            const isAgent = msg.sender_type === "agent";
            return (
              <div key={msg.id} className={`flex gap-3 ${isCustomer ? "flex-row-reverse" : ""}`}>
                <div className={`rounded-full p-2 h-8 w-8 flex items-center justify-center shrink-0 ${
                  isAgent ? "bg-blue-600" : "bg-gray-200"
                }`}>
                  {isAgent ? (
                    <Bot className="h-4 w-4 text-white" />
                  ) : (
                    <User className="h-4 w-4 text-gray-600" />
                  )}
                </div>

                <div className={`max-w-[75%] rounded-2xl px-4 py-3 ${
                  isCustomer
                    ? "bg-blue-600 text-white rounded-tr-sm"
                    : "bg-gray-100 text-gray-800 rounded-tl-sm"
                }`}>
                  {isAgent && (
                    <p className="text-xs font-semibold text-blue-600 mb-1">AI Support Agent</p>
                  )}
                  <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                  <p className={`text-xs mt-1 ${isCustomer ? "text-blue-200" : "text-gray-400"}`}>
                    {formatDateTime(msg.created_at)}
                  </p>
                </div>
              </div>
            );
          })}

          {sending && (
            <div className="flex gap-3">
              <div className="bg-blue-600 rounded-full p-2 h-8 w-8 flex items-center justify-center">
                <Bot className="h-4 w-4 text-white" />
              </div>
              <div className="bg-gray-100 rounded-2xl rounded-tl-sm px-4 py-3">
                <div className="flex gap-1 items-center h-5">
                  <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                  <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <div className="border-t border-gray-200 p-4">
          {error && <ErrorMsg message={error} />}
          {isClosed ? (
            <div className="flex items-center gap-2 text-sm text-gray-500 bg-gray-50 rounded-lg px-4 py-3">
              <Clock className="h-4 w-4" />
              This ticket is {ticket.status}. Create a new ticket if you need further assistance.
            </div>
          ) : (
            <form onSubmit={send} className="flex gap-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="input flex-1"
                placeholder="Type your message… (e.g. I want a refund for order #4)"
                disabled={sending}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) send(e); }}
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="btn-primary px-4 flex items-center gap-2 shrink-0"
              >
                {sending ? <Spinner className="h-4 w-4" /> : <Send className="h-4 w-4" />}
                <span className="hidden sm:block">Send</span>
              </button>
            </form>
          )}
          {!isClosed && (
            <p className="text-xs text-gray-400 mt-2">
              💡 Try: "I want a refund for order #1" · "What is your return policy?" · "Check status of order #4"
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
