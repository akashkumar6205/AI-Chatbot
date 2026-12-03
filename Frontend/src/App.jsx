import { useEffect, useRef, useState } from 'react'
import { io } from "socket.io-client";
import './App.css'

const BACKEND_URL = (import.meta.env.VITE_BACKEND_URL || "http://localhost:3000").replace(/\/+$/, "");

function formatTime(date) {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function App() {
  const [messages, setMessages] = useState([])
  const [inputValue, setInputValue] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [connectionState, setConnectionState] = useState('connecting')
  const [connectionError, setConnectionError] = useState('')

  const socketRef = useRef(null)
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isTyping])

  const handleSendMessage = (event) => {
    event?.preventDefault()

    const trimmed = inputValue.trim()
    if (!trimmed) return

    const userMessage = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      role: 'user',
      text: trimmed,
      timestamp: formatTime(new Date()),
    }

    setMessages((prevHistory) => [...prevHistory, userMessage])

    if (socketRef.current?.connected) {
      socketRef.current.emit("ai-message", trimmed);
      setIsTyping(true)
    } else {
      const reason = connectionError
        ? `Not connected to ${BACKEND_URL} (${connectionError}).`
        : `Still connecting to ${BACKEND_URL}. If the backend is on Render's free tier, wait ~30-50s for it to wake up and try again.`
      setMessages((prevHistory) => [
        ...prevHistory,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          role: 'assistant',
          text: reason,
          timestamp: formatTime(new Date()),
        },
      ])
    }

    setInputValue('')
    inputRef.current?.focus()
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      handleSendMessage()
    }
  }

  const handleClearHistory = () => {
    setIsTyping(false)
    setMessages([])
    inputRef.current?.focus()
  }

  useEffect(() => {
    const socketInstance = io(BACKEND_URL);
    socketRef.current = socketInstance;

    const appendAssistantMessage = (text) => {
      const botMessage = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        role: 'assistant',
        text,
        timestamp: formatTime(new Date()),
      }
      setMessages((prevHistory) => [...prevHistory, botMessage])
      setIsTyping(false)
    }

    socketInstance.on("connect", () => {
      setConnectionState('connected')
      setConnectionError('')
    })

    socketInstance.on("disconnect", () => {
      setConnectionState('connecting')
    })

    socketInstance.on("connect_error", (err) => {
      console.error("Socket connection error:", err.message)
      setConnectionState('error')
      setConnectionError(err.message || 'Connection failed')
    })

    socketInstance.on("ai-message-response", (payload) => {
      const replyText = typeof payload === 'string' ? payload : payload?.response
      if (replyText) {
        appendAssistantMessage(replyText)
      } else {
        setIsTyping(false)
      }
    })

    socketInstance.on("ai-message-error", (payload) => {
      appendAssistantMessage(payload?.message || 'Sorry, I could not generate a response.')
    })

    return () => {
      socketInstance.off("connect")
      socketInstance.off("disconnect")
      socketInstance.off("connect_error")
      socketInstance.off("ai-message-response")
      socketInstance.off("ai-message-error")
      socketInstance.disconnect()
      socketRef.current = null
    }
  }, []);


  return (
    <div className="chat-shell">
      <header className="chat-header">
        <div className="chat-brand">
          <div className="chat-avatar" aria-hidden="true">
            AI
          </div>
          <div>
            <h1 className="chat-title">AI Chatbot</h1>
            <p className="chat-subtitle">
              <span className="status-dot" aria-hidden="true" />
              {connectionState === 'connected'
                ? 'Ready'
                : connectionState === 'error'
                  ? 'Disconnected'
                  : 'Connecting...'}{' '}
              · {messages.length}{' '}
              {messages.length === 1 ? 'message' : 'messages'} in history
            </p>
          </div>
        </div>

        <button
          type="button"
          className="clear-btn"
          onClick={handleClearHistory}
          disabled={messages.length === 0 && !isTyping}
        >
          Clear chat
        </button>
      </header>

      <main className="chat-messages" role="log" aria-live="polite">
        {messages.length === 0 ? (
          <section className="empty-state" aria-label="Empty conversation">
            <div className="empty-badge" aria-hidden="true">
              💬
            </div>
            <h2>Start a conversation</h2>


          </section>
        ) : (
          <ul className="message-list">
            {messages.map((message) => {
              const isUser = message.role === 'user'
              return (
                <li
                  key={message.id}
                  className={`message-row ${isUser ? 'message-row--user' : 'message-row--assistant'}`}
                >
                  {!isUser && (
                    <div className="message-sender-badge" aria-hidden="true">
                      AI
                    </div>
                  )}
                  <div
                    className={`message-bubble ${isUser ? 'message-bubble--user' : 'message-bubble--assistant'}`}
                  >
                    <p className="message-text">{message.text}</p>
                    <span className="message-meta">
                      {isUser ? 'You' : 'Assistant'} · {message.timestamp}
                    </span>
                  </div>
                </li>
              )
            })}

            {isTyping && (
              <li className="message-row message-row--assistant">
                <div className="message-sender-badge" aria-hidden="true">
                  AI
                </div>
                <div className="message-bubble message-bubble--assistant typing-bubble">
                  <span className="typing-dots" aria-label="Assistant is typing">
                    <span />
                    <span />
                    <span />
                  </span>
                </div>
              </li>
            )}
          </ul>
        )}
        <div ref={messagesEndRef} />
      </main>

      <footer className="chat-composer-wrapper">
        <form className="chat-composer" onSubmit={handleSendMessage}>
          <textarea
            ref={inputRef}
            className="chat-input"
            value={inputValue}
            onChange={(event) => setInputValue(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type your message here..."
            aria-label="Message input"
            rows={1}
          />
          <button
            type="submit"
            className="send-btn"
            disabled={!inputValue.trim()}
          >
            <span>Send</span>
            <svg
              className="send-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M22 2 11 13" />
              <path d="m22 2-7 20-4-9-9-4Z" />
            </svg>
          </button>
        </form>
        <p className="composer-hint">
          Press <kbd>Enter</kbd> to send · <kbd>Shift + Enter</kbd> for a new
          line
        </p>
      </footer>
    </div>
  )
}

export default App
