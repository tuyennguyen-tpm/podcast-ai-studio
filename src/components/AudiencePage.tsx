import React, { useState } from 'react';
import { Send, Tv } from 'lucide-react';
import { submitWebAudienceComment } from '../services/commentSources';

interface AudiencePageProps {
  room: string;
}

export const AudiencePage: React.FC<AudiencePageProps> = ({ room }) => {
  const [author, setAuthor] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sentLog, setSentLog] = useState<Array<{ author: string; text: string }>>([]);
  const [msg, setMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    setMsg('');
    try {
      const res = await submitWebAudienceComment(room, author || 'Khán giả', text);
      if (res.ok) {
        setSentLog((prev) => [{ author: author || 'Khán giả', text: text.trim() }, ...prev].slice(0, 12));
        setText('');
        setMsg('✅ Đã gửi câu hỏi thẳng tới MC AI trên sóng trực tiếp!');
      } else {
        setMsg(`⚠️ ${res.error || 'Chưa gửi được câu hỏi.'}`);
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '18px' }}>
      <div
        style={{
          width: '100%',
          maxWidth: '460px',
          background: '#0d1323',
          border: '1px solid rgba(56,189,248,0.28)',
          borderRadius: '18px',
          padding: '22px',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'linear-gradient(135deg,#0284c7,#7c3aed)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Tv size={22} />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>Gửi câu hỏi tới MC AI trực tiếp</div>
            <div style={{ fontSize: '0.76rem', color: '#94a3b8' }}>Phòng phát sóng: <strong>{room}</strong></div>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div>
            <label className="field-label">Tên của bạn</label>
            <input
              className="studio-input"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Ví dụ: Minh Hằng, Anh Tuấn..."
              maxLength={48}
            />
          </div>
          <div>
            <label className="field-label">Câu hỏi / Bình luận gửi lên sóng</label>
            <textarea
              className="studio-textarea"
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Hỏi bất cứ điều gì (thời sự, sản phẩm, tư vấn, trò chuyện...)"
              maxLength={320}
            />
          </div>
          <button type="submit" className="studio-btn primary" disabled={sending || !text.trim()} style={{ padding: '10px 14px' }}>
            <Send size={15} /> {sending ? 'Đang gửi...' : 'Gửi câu hỏi lên sóng ngay'}
          </button>
        </form>

        {msg && <div style={{ fontSize: '0.78rem', color: '#6ee7b7', fontWeight: 600 }}>{msg}</div>}

        {sentLog.length > 0 && (
          <div style={{ borderTop: '1px solid rgba(148,163,184,0.18)', paddingTop: '10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#94a3b8' }}>Câu hỏi bạn vừa gửi:</div>
            {sentLog.map((it, idx) => (
              <div key={idx} style={{ background: '#131b30', borderRadius: '9px', padding: '7px 10px', fontSize: '0.78rem' }}>
                <strong style={{ color: '#7dd3fc' }}>{it.author}: </strong>{it.text}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
