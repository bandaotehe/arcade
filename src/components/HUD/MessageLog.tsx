import { useEffect, useRef } from 'react';
import type { GameMessage } from '../../engine/types';

interface Props {
  messages: GameMessage[];
}

export function MessageLog({ messages }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ref.current) {
      ref.current.scrollTop = ref.current.scrollHeight;
    }
  }, [messages.length]);

  if (messages.length === 0) return null;

  return (
    <div className="message-log" ref={ref}>
      {messages.slice(-20).map((msg, i) => (
        <div key={i} className="msg">{msg.text}</div>
      ))}
    </div>
  );
}
