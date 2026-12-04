import { useEffect, useRef, useState, type FormEvent } from "react"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faComments, faPaperPlane } from "@fortawesome/free-solid-svg-icons"
import { API_URL } from "../api/client"
import { useAuth } from "../context/AuthContext"
import { cn, inputClass } from "../lib/styles"
import { Avatar, Button } from "./ui"

interface Message {
    messageId:number,
    userId: number;
    message: string;
}

interface ChatComponentProps {
    /** The ticket this chat belongs to */
    ticketId: number;
    /** Sets the chat's max height, e.g. "max-h-[400px]". It grows with messages up to this, then the list scrolls. */
    className?: string;
}

// Connect through the same /api proxy as normal requests, so the browser sends the login cookie
const chatSocketUrl = (ticketId: number) => {
    const url = new URL(`${API_URL}/ws/chat/${ticketId}`, window.location.href);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    return url.toString();
};

export default function ChatComponent({ ticketId, className }: ChatComponentProps) {

    const { user } = useAuth();
    const myId = user?.id ?? 1;

    const [messages, setMessages] = useState<Message[]>([]);
    const inputRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLDivElement>(null);
    const socketRef = useRef<WebSocket | null>(null);

    useEffect(()=>{
        const socket = new WebSocket(chatSocketUrl(ticketId));
        socketRef.current = socket

        socket.onopen=()=>{
            console.log("Socket Connected...")
        }

        socket.onmessage = (event) => {
            const receivedMessage: Message = JSON.parse(event.data);
            console.log("recieved data",receivedMessage);
            setMessages(prev => [...prev, receivedMessage]);
        };

        socket.onclose=()=>{
            console.log("Socket Disconnected...")
        }

        socket.onerror = () => {
            console.log("Connection error");
        };

        return(()=>{
            socket.close();
        })
    },[ticketId])

    // Keep the newest message in view
    useEffect(() => {
        const list = listRef.current;
        if (list) list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
    }, [messages]);

    // A form submit, so both the Send button and the Enter key send the message
    const handleSendMessages = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const input = inputRef.current;
        if (!input) return;

        const text = input.value.trim();
        if (!text) return;

        const messageObj: Message = {
            messageId : 1,
            userId: myId,
            message: text,
        }
        setMessages(prev=>[...prev,messageObj]);
        if (!socketRef.current) return null;
        socketRef.current.send(JSON.stringify(messageObj))
        input.value = "";
        input.focus();
    }

    return (
        // No fixed height: the chat is as tall as its messages, up to the max height from className
        <div className={cn("flex max-h-[420px] flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-sm", className)}>

            {/* min-h-0 lets this list shrink below its content, so it scrolls instead of pushing the message bar out */}
            <div ref={listRef} className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-4 py-4">
                {messages.length === 0 ? (
                    <div className="m-auto flex flex-col items-center gap-2 text-center text-fg-3">
                        <span className="grid size-11 place-items-center rounded-xl bg-surface-hover text-lg">
                            <FontAwesomeIcon icon={faComments} />
                        </span>
                        <p className="text-sm">No messages yet. Start the conversation below.</p>
                    </div>
                ) : (
                    messages.map((message, index) => {
                        const isMine = message.userId === myId;
                        // Consecutive messages from one person form a group: name and avatar once
                        const startsGroup = index === 0 || messages[index - 1].userId !== message.userId;
                        const name = isMine ? "You" : `User #${message.userId}`;

                        return (
                            <div
                                key={index}
                                className={cn(
                                    "flex items-end gap-2",
                                    isMine ? "justify-end" : "justify-start",
                                    startsGroup && index > 0 && "mt-3"
                                )}
                            >
                                {!isMine && (
                                    <div className="w-[26px] shrink-0">
                                        {startsGroup && <Avatar id={message.userId} name={name} size="sm" />}
                                    </div>
                                )}

                                <div className={cn("flex max-w-[75%] flex-col", isMine ? "items-end" : "items-start")}>
                                    {startsGroup && (
                                        <span className="mb-1 px-1 text-xs text-fg-3">{name}</span>
                                    )}
                                    <span
                                        className={cn(
                                            "whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-md leading-snug",
                                            isMine
                                                ? "rounded-br-sm bg-primary text-white"
                                                : "rounded-bl-sm bg-surface-hover text-fg"
                                        )}
                                    >
                                        {message.message}
                                    </span>
                                </div>
                            </div>
                        )
                    })
                )}
            </div>

            <form
                onSubmit={handleSendMessages}
                className="flex items-center gap-2 border-t border-line bg-surface-2 p-3"
            >
                <input
                    type="text"
                    ref={inputRef}
                    placeholder="Comment Your Message"
                    aria-label="Message"
                    autoComplete="off"
                    className={inputClass("md", "flex-1")}
                />
                <Button type="submit" variant="primary" aria-label="Send message">
                    <FontAwesomeIcon icon={faPaperPlane} />
                    <span className="max-sm:hidden">Send</span>
                </Button>
            </form>

        </div>

    )
}
