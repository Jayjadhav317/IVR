import { useEffect, useState } from 'react';
import { SearchIcon } from '../../assets/icons/index.jsx';

/** Mobile number search box. Calls onSearch shortly after the user stops typing. */
export default function SearchBar({ value, onSearch }) {
  const [text, setText] = useState(value);

  useEffect(() => setText(value), [value]);

  useEffect(() => {
    if (text === value) return undefined;
    const timer = setTimeout(() => onSearch(text), 300);
    return () => clearTimeout(timer);
  }, [text, value, onSearch]);

  return (
    <div className="search-bar">
      <SearchIcon size={18} />
      <input
        type="search"
        inputMode="tel"
        maxLength={20}
        placeholder="Search by mobile number"
        aria-label="Search by mobile number"
        value={text}
        onChange={(e) => setText(e.target.value.replace(/[^\d\s()+-]/g, ''))}
      />
    </div>
  );
}
