import React, {
  useReducer,
  useEffect,
  useState,
  createContext,
  useContext,
  useMemo,
  useCallback,
  useRef,
} from "react";

function useLocalStorage(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const savedValue = localStorage.getItem(key);
      return savedValue !== null ? JSON.parse(savedValue) : initialValue;
    } catch (error) {
      console.error("Lỗi đọc LocalStorage", error);
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error("Lỗi ghi LocalStorage", error);
    }
  }, [key, value]);

  return [value, setValue];
}

const ReactLearning = () => {
  const [name, setName] = useLocalStorage("user_name", "");

  return (
    <div className="p-8 max-w-md mx-auto border rounded-xl my-8 space-y-4 text-center">
      <div className="space-x-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="border p-2 rounded text-sm w-full focus:outline-none focus:border-blue-500"
        />
      </div>

      <div className="p-3 border rounded bg-gray-50 text-xs">
        <p>
          Xin chào:{" "}
          <strong className="text-blue-600">{name || "Ẩn danh"}</strong>
        </p>
      </div>

      <button
        onClick={() => setName("")}
        className="bg-red-50 hover:bg-red-100 text-red-600 px-3 py-1.5 rounded text-xs font-medium"
      >
        Xóa tên (Reset)
      </button>

      <p className="text-[11px] text-gray-400 italic">
        💡 Hãy gõ thử một cái tên, sau đó bấm{" "}
        <strong>F5 (Refresh trang)</strong>. Tên của bạn vẫn sẽ nằm nguyên đó!
      </p>
    </div>
  );
};

export default ReactLearning;
