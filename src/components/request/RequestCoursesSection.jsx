import { Plus } from "lucide-react";
import React from "react";
import CourseRow from "./CourseRow.jsx";

export default function RequestCoursesSection({ f, db, me, offered, change }) {
  return (
    <section>
      <h3 className="mb-4 font-bold">3. 수업·분반·결석 날짜</h3>
      <div className="space-y-3">
        {f.classes.map((v, i) => (
          <CourseRow
            key={i}
            index={i}
            value={v}
            courses={offered}
            professors={db.professors}
            student={me}
            onChange={(next) =>
              change(
                "classes",
                f.classes.map((x, j) => (i === j ? next : x)),
              )
            }
            onDelete={() =>
              change(
                "classes",
                f.classes.filter((_, j) => i !== j),
              )
            }
          />
        ))}
      </div>
      <button
        type="button"
        className="btn secondary mt-3"
        onClick={() =>
          change("classes", [...f.classes, { courseId: "", dates: "" }])
        }
      >
        <Plus className="h-4 w-4" />
        다른 수업 추가
      </button>
    </section>
  );
}
