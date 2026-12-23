import React, { useEffect, useState, useRef, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { motion } from "framer-motion";
import {
  HiOutlineClock,
  HiOutlineClipboardDocumentCheck,
  HiOutlineExclamationTriangle,
  HiOutlineInformationCircle,
  HiChevronRight,
  HiCheckBadge,
} from "react-icons/hi2";

const TakeExam = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [exam, setExam] = useState(null);
  const [answers, setAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false); // Tránh nộp 2 lần
  const timerRef = useRef();
  const [warningCount, setWarningCount] = useState(0); // Đếm số lần cảnh báo chuyển tab

  // AUTO-SUBMIT KHI THOÁT TRANG
  const timeRef = useRef();
  const answersRef = useRef({});
  const timeLeftRef = useRef(0);
  const isSubmittingRef = useRef(false);
  const examRef = useRef(null);

  // Cập nhật Refs mỗi khi State thay đổi
  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);
  useEffect(() => {
    timeLeftRef.current = timeLeft;
  }, [timeLeft]);
  useEffect(() => {
    isSubmittingRef.current = isSubmitting;
  }, [isSubmitting]);
  useEffect(() => {
    examRef.current = exam;
  }, [exam]);

  // Hàm nộp bài "khẩn cấp" khi người dùng cố tình thoát trang
  const emergencySubmit = async () => {
    // Nếu đang trong quá trình nộp rồi hoặc chưa tải xong đề thì bỏ qua
    if (isSubmittingRef.current || !examRef.current) return;

    isSubmittingRef.current = true; // Chặn các luồng nộp bài khác
    const token = localStorage.getItem("token");

    const formattedAnswers = Object.entries(answersRef.current).map(
      ([key, value]) => ({
        questionId: key,
        content: value,
      }),
    );

    const data = {
      examId: id,
      answers: formattedAnswers,
      // timeSpent: examRef.current.duration * 60 - timeLeftRef.current,

      // Đảm bảo timeSpent luôn là số dương, tránh trường hợp lỗi đồng hồ khiến timeLeft âm
      timeSpent: Math.max(
        0,
        examRef.current.duration * 60 - timeLeftRef.current,
      ),
    };

    try {
      // Sử dụng axios để nộp bài
      await axios.post(`http://localhost:5000/api/submissions/submit`, data, {
        headers: { Authorization: `Bearer ${token}` },
      });
      console.log("Auto-submitted due to exit");
    } catch (e) {
      console.error("Auto-submit failed", e);
    }
  };

  // 1. Logic Fetch Data
  useEffect(() => {
    const fetchExam = async () => {
      const token = localStorage.getItem("token");
      try {
        const res = await axios.get(`http://localhost:5000/api/exams/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        setExam(res.data);
        setTimeLeft(res.data.duration * 60);
      } catch (err) {
        const msg = err.response?.data?.message || "Không thể tải đề thi";
        alert(msg);
        navigate("/exam-list");
      }
    };
    if (id) fetchExam();
  }, [id, navigate]);

  useEffect(() => {
    if (!exam || isSubmitting) return;

    timeRef.current = setInterval(() => {
      setTimeLeft((prev) => Math.max(prev - 1, 0));
    }, 1000);

    return () => clearInterval(timeRef.current);
  }, [exam, isSubmitting]);

  useEffect(() => {
    if (timeLeft === 0 && exam && !isSubmitting) {
      autoSubmitExam();
    }
  }, [timeLeft, exam, isSubmitting]);

  // 3. Logic lắng nghe sự kiện chuyển Tab
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        setWarningCount((prev) => prev + 1);
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  // 4. Logic xử lý khi số lần vi phạm thay đổi (Side Effect)
  useEffect(() => {
    if (warningCount === 0) return; // Bỏ qua lần đầu mount

    if (warningCount >= 3) {
      alert(
        "BẠN ĐÃ VI PHẠM QUY CHẾ THI QUÁ 3 LẦN! Hệ thống tự động hủy bài thi.",
      );
      // Sử dụng replace: true để học sinh không thể nhấn "Back" quay lại trang thi
      navigate("/exam-list", { replace: true });
    } else {
      alert(
        `Cảnh báo: Bạn không được rời khỏi tab bài làm! (Vi phạm: ${warningCount}/3)`,
      );
    }
  }, [warningCount, navigate]);

  useEffect(() => {
    // 1. Sự kiện tắt Tab hoặc F5 trình duyệt
    const handleBeforeUnload = (e) => {
      if (!isSubmittingRef.current) {
        emergencySubmit(); // Gọi nộp bài
        e.preventDefault();
        e.returnValue = ""; // Hiển thị thông báo xác nhận của trình duyệt
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    // 2. Sự kiện chuyển trang TRONG ứng dụng (VD: nhấn link menu, nhấn Back)
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      if (!isSubmittingRef.current && examRef.current) {
        emergencySubmit();
      }
    };
  }, [id]);

  const handleAnswerChange = (qId, value) => {
    setAnswers((prev) => ({ ...prev, [qId]: value }));
  };

  const processSubmit = async () => {
    // Tránh nộp nhiều lần nếu người dùng click liên tục hoặc nếu đã tự động nộp khi hết giờ
    if (isSubmitting || !exam) return;
    setIsSubmitting(true);
    isSubmittingRef.current = true;
    clearInterval(timerRef.current);

    const token = localStorage.getItem("token");
    const formattedAnswers = Object.entries(answers).map(([key, value]) => ({
      questionId: key,
      content: value,
    }));

    try {
      await axios.post(
        `http://localhost:5000/api/submissions/submit`,
        {
          examId: id,
          answers: formattedAnswers,
          // timeSpent: exam.duration * 60 - timeLeft,

          // Đảm bảo timeSpent luôn là số dương, tránh trường hợp lỗi đồng hồ khiến timeLeft âm
          timeSpent: Math.max(0, exam.duration * 60 - timeLeft),
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      alert("Đã nộp bài thành công!");
      navigate("/view-results", { replace: true });
    } catch (err) {
      setIsSubmitting(false);
      isSubmittingRef.current = false;
      const errMsg = err.response?.data?.message || err.message;
      alert("Lỗi khi nộp bài: " + errMsg);
    }
  };

  const getTotalQuestionCount = useMemo(() => {
    if (!exam?.questions) return 0;

    return exam.questions.reduce((total, q) => {
      if (q.type === "instruction") return total;

      if (q.type === "passage_group") {
        return total + (q.subQuestions?.length || 0);
      }
      return total + 1;
    }, 0);
  }, [exam]);

  const submitExam = async () => {
    const totalQuestions = getTotalQuestionCount;
    const answeredCount = Object.keys(answers).filter((key) => {
      const value = answers[key];
      return String(value || "").trim() !== "";
    }).length;

    const unansweredCount = totalQuestions - answeredCount;

    const message =
      unansweredCount > 0
        ? `Bạn còn ${unansweredCount} câu chưa trả lời. Bạn vẫn muốn nộp bài?`
        : "Bạn có chắc chắn muốn nộp bài?";

    if (!window.confirm(message)) return;

    await processSubmit();
  };

  const autoSubmitExam = async () => {
    alert("Hết giờ làm bài! Hệ thống sẽ tự động nộp bài.");
    await processSubmit();
  };

  if (!exam)
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50">
        <div className="w-16 h-16 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
        <div className="mt-4 text-slate-500 font-bold uppercase tracking-widest">
          Đang tải đề thi...
        </div>
      </div>
    );

  let cumulativeQuestionNumber = 0;

  return (
    <div className="min-h-screen bg-[#f8fafc] pb-20 font-sans">
      <style>{`
        mark { background-color: #fef08a; color: #854d0e; padding: 0 2px; border-radius: 2px; }
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
      `}</style>

      {/* Header */}
      <div className="bg-white/80 backdrop-blur-md border-b sticky top-0 z-50 px-6 py-4 shadow-sm">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          {/* Cánh trái: Logo & Tiêu đề */}
          <div className="flex items-center gap-4 flex-1">
            <div className="bg-indigo-600 p-2.5 rounded-xl text-white shadow-lg shrink-0">
              <HiOutlineClipboardDocumentCheck size={24} />
            </div>
            <div className="truncate">
              <h1 className="text-lg md:text-xl font-black text-slate-800 uppercase tracking-tight truncate max-w-[200px] md:max-w-md">
                {exam.title}
              </h1>
              <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5 tracking-widest">
                Đang thực hiện bài thi
              </p>
            </div>
          </div>

          {/* Cánh giữa: Lượt thi & Điểm số (Ẩn trên mobile nếu quá chật) */}
          <div className="hidden lg:flex items-center gap-8 mr-8">
            <div>
              <button
                onClick={submitExam}
                disabled={isSubmitting}
                className={`group relative overflow-hidden px-4 py-2 rounded-xl font-bold text-xs tracking-wider uppercase transition-all duration-200 cursor-pointer ${
                  isSubmitting
                    ? "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed"
                    : "bg-indigo-50 text-indigo-600 border border-indigo-200/80 hover:bg-indigo-100 hover:text-indigo-700 hover:border-indigo-300 shadow-sm"
                }`}
              >
                <span className="relative z-10 flex items-center gap-2">
                  {isSubmitting ? (
                    <>
                      <svg
                        className="animate-spin h-3.5 w-3.5 text-indigo-400"
                        viewBox="0 0 24 24"
                        fill="none"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        ></circle>
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        ></path>
                      </svg>
                      <span>Đang nộp...</span>
                    </>
                  ) : (
                    <>
                      <span>Nộp bài</span>
                      <HiChevronRight
                        size={14}
                        className="transition-transform duration-200 group-hover:translate-x-1"
                      />
                    </>
                  )}
                </span>
              </button>
            </div>
            <div className="flex flex-col items-end">
              <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                Lượt thi
              </div>
              <div className="text-sm font-bold text-slate-700">
                {exam.maxAttempts > 0
                  ? `Tối đa ${exam.maxAttempts} lần`
                  : "Không giới hạn"}
              </div>
            </div>
            <div className="h-8 w-px bg-slate-100"></div> {/* Vạch ngăn cách */}
            <div className="flex flex-col items-end">
              <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                Thang điểm
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-lg font-black text-indigo-600">
                  {exam?.totalPoints || 0}
                </span>
                <span className="text-[10px] font-bold text-indigo-400 uppercase">
                  điểm
                </span>
              </div>
            </div>
          </div>

          {/* Cánh phải: Đồng hồ */}
          <div
            className={`flex items-center gap-3 px-5 py-2 md:px-7 md:py-3 rounded-2xl border-2 transition-all shadow-sm ${
              timeLeft < 300
                ? "bg-red-50 border-red-200 text-red-600 animate-pulse"
                : "bg-slate-900 border-slate-800 text-white shadow-xl shadow-slate-200"
            }`}
          >
            <HiOutlineClock
              size={20}
              className={timeLeft < 300 ? "animate-spin-slow" : ""}
            />
            <span className="text-xl md:text-2xl font-mono font-black">
              {Math.floor(timeLeft / 60)}:
              {(timeLeft % 60).toString().padStart(2, "0")}
            </span>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto mt-10 px-4 space-y-12">
        {exam.questions.map((q, idx) => {
          const mainId = q._id || q.id;

          if (q.type === "instruction") {
            return (
              <div
                key={idx}
                className="max-w-4xl mx-auto bg-slate-100/50 border-2 border-dashed border-slate-200 p-6 rounded-3xl flex items-start gap-4"
              >
                <div className="bg-white p-2 rounded-xl text-slate-400 shadow-sm">
                  <HiOutlineInformationCircle size={24} />
                </div>
                <div>
                  <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">
                    Hướng dẫn làm bài
                  </h4>
                  <div
                    className="text-slate-600 font-medium"
                    dangerouslySetInnerHTML={{ __html: q.content }}
                  />
                </div>
              </div>
            );
          }

          if (q.type === "passage_group") {
            return (
              <div
                key={idx}
                className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start"
              >
                <div className="bg-white p-8 rounded-[2.5rem] shadow-xl border border-slate-200 lg:sticky lg:top-28 max-h-[75vh] overflow-y-auto custom-scrollbar">
                  <span className="bg-purple-100 text-purple-700 text-[10px] px-3 py-1 rounded-full font-black uppercase mb-4 inline-block">
                    Reading Passage
                  </span>
                  <h2
                    className="text-xl font-black text-slate-800 mb-6"
                    dangerouslySetInnerHTML={{ __html: q.content }}
                  />
                  <div
                    className="prose prose-slate max-w-none text-slate-600 font-serif text-lg"
                    dangerouslySetInnerHTML={{ __html: q.passage }}
                  />
                </div>
                <div className="space-y-6">
                  {q.subQuestions?.map((sub, sIdx) => {
                    cumulativeQuestionNumber++;
                    const subId = sub._id || sub.id;
                    const isAnswered = !!answers[subId];
                    return (
                      <div
                        key={subId || sIdx}
                        id={`question-${subId}`}
                        className={`bg-white p-8 rounded-4xl shadow-md border-2 transition-all ${isAnswered ? "border-purple-100" : "border-slate-50"}`}
                      >
                        <div className="flex justify-between items-center mb-4">
                          <span className="text-purple-600 font-black text-sm uppercase">
                            CÂU {cumulativeQuestionNumber}
                          </span>
                          {isAnswered && (
                            <HiCheckBadge
                              className="text-emerald-500"
                              size={20}
                            />
                          )}
                        </div>
                        <p className="font-bold text-slate-800 text-lg mb-6">
                          {sub.content}
                        </p>
                        <div className="grid gap-3">
                          {sub.options.map((opt, i) => (
                            <label
                              key={i}
                              className={`flex items-center p-4 border-2 rounded-2xl cursor-pointer transition-all ${answers[subId] === opt ? "border-purple-500 bg-purple-50" : "border-slate-50 hover:bg-slate-50"}`}
                            >
                              <input
                                type="radio"
                                name={`sub-question-${subId || sIdx}`}
                                autoComplete="off"
                                checked={answers[subId] === opt}
                                onChange={() => handleAnswerChange(subId, opt)}
                                className="w-5 h-5 text-purple-600"
                              />
                              <span className="ml-4 font-medium">{opt}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          }

          // Single Question
          cumulativeQuestionNumber++;
          const isAnswered = !!answers[mainId];
          return (
            <div
              key={mainId || idx}
              id={`question-${mainId}`}
              className="max-w-4xl mx-auto bg-white p-10 rounded-[2.5rem] shadow-xl border border-slate-200 relative overflow-hidden"
            >
              <div
                className={`absolute top-0 left-0 w-2 h-full transition-colors ${isAnswered ? "bg-emerald-500" : "bg-indigo-500"}`}
              />
              <div className="flex justify-between items-center mb-4">
                <span className="text-indigo-600 font-black text-sm uppercase tracking-widest">
                  Câu hỏi {cumulativeQuestionNumber}
                </span>
                {isAnswered && (
                  <span className="text-emerald-600 text-[10px] font-bold bg-emerald-50 px-2 py-1 rounded">
                    ĐÃ TRẢ LỜI
                  </span>
                )}
              </div>
              <div
                className="text-xl font-bold text-slate-800 mb-8"
                dangerouslySetInnerHTML={{ __html: q.content }}
              />
              {/*  */}
              {q.type === "multiple_choice" ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {q.options.map((opt, i) => (
                    <label
                      key={i}
                      className={`flex items-center p-5 border-2 rounded-2xl cursor-pointer transition-all ${answers[mainId] === opt ? "border-indigo-500 bg-indigo-50 shadow-md" : "border-slate-50 hover:border-indigo-200 hover:bg-slate-50"}`}
                    >
                      <input
                        type="radio"
                        name={`question-${mainId || idx}`}
                        autoComplete="off"
                        checked={answers[mainId] === opt}
                        onChange={() => handleAnswerChange(mainId, opt)}
                        className="w-6 h-6 text-indigo-600"
                      />
                      <span className="ml-4 font-bold text-slate-700">
                        <span className="mr-2 opacity-30">
                          {String.fromCharCode(65 + i)}.
                        </span>
                        {opt}
                      </span>
                    </label>
                  ))}
                </div>
              ) : (
                <textarea
                  className="w-full p-6 bg-slate-50 border-2 border-slate-100 rounded-4xl focus:border-indigo-400 focus:bg-white outline-none transition-all font-medium text-slate-700 min-h-[200px]"
                  placeholder="Nhập câu trả lời..."
                  value={answers[mainId] || ""}
                  onChange={(e) => handleAnswerChange(mainId, e.target.value)}
                />
              )}
            </div>
          );
        })}

        {/* Submit */}
        <div className="max-w-4xl mx-auto pt-10 border-t border-slate-100">
          <button
            onClick={submitExam}
            disabled={isSubmitting}
            className={`group relative w-full flex items-center justify-center text-white text-xl font-black py-8 rounded-[2.5rem] transition-all shadow-2xl active:scale-[0.98] overflow-hidden ${isSubmitting ? "bg-slate-400" : "bg-slate-900 hover:bg-indigo-600"}`}
          >
            <span className="relative z-10 flex items-center gap-3">
              {isSubmitting ? "ĐANG NỘP BÀI..." : "NỘP BÀI HOÀN TẤT"}{" "}
              <HiChevronRight size={24} />
            </span>
          </button>
        </div>
      </div>

      {/* SIDEBAR TÌM CÂU HỎI (HỌC SINH) */}
      <div className="fixed left-8 top-[50%] -translate-y-1/2 z-[100] hidden xl:block animate-in fade-in slide-in-from-left-10 duration-500">
        <div className="bg-white/90 backdrop-blur-2xl p-5 rounded-[3rem] border border-slate-200 shadow-[0_20px_50px_rgba(79,70,229,0.15)] w-24 flex flex-col items-center gap-6 transition-all hover:border-indigo-300">
          <div className="relative group w-14">
            <input
              type="number"
              placeholder="#"
              className="w-14 h-14 bg-slate-100 border-2 border-transparent rounded-2xl text-center text-indigo-600 font-black text-xl outline-none focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-50 transition-all [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none placeholder:text-slate-300"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const targetNum = parseInt(e.target.value);
                  let targetId = null;
                  let currentNum = 0;

                  exam?.questions?.forEach((q) => {
                    if (q.type === "instruction") return;
                    if (q.type === "passage_group") {
                      q.subQuestions?.forEach((sub) => {
                        currentNum++;
                        if (currentNum === targetNum)
                          targetId = sub._id || sub.id;
                      });
                    } else {
                      currentNum++;
                      if (currentNum === targetNum) targetId = q._id || q.id;
                    }
                  });

                  if (targetId) {
                    const el = document.getElementById(`question-${targetId}`);
                    if (el) {
                      el.scrollIntoView({
                        behavior: "smooth",
                        block: "center",
                      });
                      e.target.blur();
                    }
                  } else {
                    alert("Không tìm thấy câu số " + targetNum);
                  }
                }
              }}
            />
          </div>

          <div className="w-10 h-[2px] bg-gradient-to-r from-transparent via-slate-200 to-transparent"></div>

          <div className="flex flex-col items-center">
            <div className="text-slate-800 font-black text-xl leading-none">
              {Object.keys(answers).length}
              <span className="text-slate-300 text-sm ml-0.5">/</span>
              <span className="text-slate-400 text-sm">
                {/* Thêm dấu ?. để bảo vệ khi exam chưa load */}
                {exam?.questions?.reduce(
                  (acc, q) =>
                    acc +
                    (q.type === "passage_group"
                      ? q.subQuestions?.length || 0
                      : q.type === "instruction"
                        ? 0
                        : 1),
                  0,
                )}
              </span>
            </div>
            <span className="text-[8px] text-slate-400 font-black uppercase mt-1">
              Progress
            </span>

            <div
              className={`mt-4 w-2 h-2 rounded-full shadow-lg ${warningCount > 0 ? "bg-red-500 animate-pulse shadow-red-200" : "bg-emerald-500 shadow-emerald-200"}`}
            ></div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TakeExam;
