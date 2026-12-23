// The nonogram editor page's script (public/nonogram/editor.html). A file of its
// own: the CSP allows no inline script the server does not name by hash.
    const MIN_SIZE = 5;
    const MAX_SIZE = 25;
    const STORAGE_KEY = "cyber-lenin-nonogram-editor-v1";

    const state = {
      rows: 15,
      cols: 15,
      cells: [],
      questions: []
    };

    const els = {
      status: document.getElementById("status"),
      grid: document.getElementById("grid"),
      preview: document.getElementById("preview"),
      title: document.getElementById("titleInput"),
      id: document.getElementById("idInput"),
      rows: document.getElementById("rowsInput"),
      cols: document.getElementById("colsInput"),
      image: document.getElementById("imageInput"),
      resize: document.getElementById("resizeButton"),
      sizeText: document.getElementById("sizeText"),
      filledText: document.getElementById("filledText"),
      markedText: document.getElementById("markedText"),
      hintText: document.getElementById("hintText"),
      save: document.getElementById("saveButton"),
      load: document.getElementById("loadButton"),
      clearMarks: document.getElementById("clearMarksButton"),
      fresh: document.getElementById("newButton"),
      file: document.getElementById("fileInput"),
      importText: document.getElementById("importText"),
      importButton: document.getElementById("importButton"),
      exportText: document.getElementById("exportText"),
      exportButton: document.getElementById("exportButton"),
      copy: document.getElementById("copyButton")
    };

    function blankCells(rows, cols) {
      return Array.from({ length: rows }, () => Array(cols).fill(0));
    }

    function clampSize(value) {
      const parsed = Number.parseInt(value, 10);
      if (!Number.isFinite(parsed)) return 15;
      return Math.max(MIN_SIZE, Math.min(MAX_SIZE, parsed));
    }

    function sanitizeId(value) {
      const cleaned = String(value || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, "-")
        .replace(/^-+|-+$/g, "");
      return cleaned || "custom-01";
    }

    function calculateRuns(values) {
      const runs = [];
      let count = 0;
      values.forEach((value) => {
        if (value === 1) {
          count += 1;
          return;
        }
        if (count > 0) {
          runs.push(count);
          count = 0;
        }
      });
      if (count > 0) runs.push(count);
      return runs;
    }

    function calculateRowHints() {
      return state.cells.map((row) => calculateRuns(row.map((value) => value === 1 ? 1 : 0)));
    }

    function calculateColHints() {
      const hints = [];
      for (let c = 0; c < state.cols; c += 1) {
        const values = [];
        for (let r = 0; r < state.rows; r += 1) {
          values.push(state.cells[r][c] === 1 ? 1 : 0);
        }
        hints.push(calculateRuns(values));
      }
      return hints;
    }

    function formatHint(values) {
      if (!values || values.length === 0) return "<span>0</span>";
      return values.map((value) => "<span>" + value + "</span>").join("");
    }

    function buildPuzzle() {
      const title = els.title.value.trim() || "새 퍼즐";
      const id = sanitizeId(els.id.value);
      els.id.value = id;
      return {
        id,
        title,
        size: [state.rows, state.cols],
        row_hints: calculateRowHints(),
        col_hints: calculateColHints(),
        solution: state.cells.map((row) => row.map((value) => value === 1 ? 1 : 0)),
        solution_image: els.image.value.trim(),
        questions: state.questions
      };
    }

    function render() {
      const rowHints = calculateRowHints();
      const colHints = calculateColHints();
      els.rows.value = state.rows;
      els.cols.value = state.cols;
      els.grid.innerHTML = "";
      els.grid.style.gridTemplateColumns = "var(--hint-w) repeat(" + state.cols + ", var(--cell))";
      els.grid.style.gridTemplateRows = "var(--hint-h) repeat(" + state.rows + ", var(--cell))";

      const corner = document.createElement("div");
      corner.className = "corner";
      corner.textContent = sanitizeId(els.id.value);
      els.grid.appendChild(corner);

      for (let c = 0; c < state.cols; c += 1) {
        const hint = document.createElement("div");
        hint.className = "hint col-hint";
        hint.dataset.colHint = c;
        hint.innerHTML = formatHint(colHints[c]);
        els.grid.appendChild(hint);
      }

      for (let r = 0; r < state.rows; r += 1) {
        const rowHint = document.createElement("div");
        rowHint.className = "hint row-hint";
        rowHint.dataset.rowHint = r;
        rowHint.innerHTML = formatHint(rowHints[r]);
        els.grid.appendChild(rowHint);

        for (let c = 0; c < state.cols; c += 1) {
          const cell = document.createElement("button");
          cell.type = "button";
          cell.className = "cell";
          cell.dataset.row = r;
          cell.dataset.col = c;
          paintCell(cell, state.cells[r][c]);
          cell.addEventListener("click", () => cycleCell(r, c));
          cell.addEventListener("contextmenu", (event) => {
            event.preventDefault();
            state.cells[r][c] = -1;
            afterChange("X 표시");
          });
          cell.addEventListener("mouseenter", () => setHover(r, c));
          cell.addEventListener("mouseleave", clearHover);
          els.grid.appendChild(cell);
        }
      }

      renderPreview();
      updateMeta();
      updateExport();
    }

    function paintCell(cell, value) {
      cell.classList.toggle("filled", value === 1);
      cell.classList.toggle("marked", value === -1);
      const labelState = value === 1 ? "채움" : value === -1 ? "X" : "빈칸";
      cell.setAttribute("aria-label", (Number(cell.dataset.row) + 1) + "행 " + (Number(cell.dataset.col) + 1) + "열 " + labelState);
    }

    function cycleCell(row, col) {
      const current = state.cells[row][col];
      state.cells[row][col] = current === 0 ? 1 : current === 1 ? -1 : 0;
      afterChange("수정됨");
    }

    function afterChange(message) {
      render();
      saveDraft(false);
      setStatus(message);
    }

    function setHover(row, col) {
      document.querySelectorAll(".cell").forEach((cell) => {
        cell.classList.toggle("row-hover", Number(cell.dataset.row) === row);
        cell.classList.toggle("col-hover", Number(cell.dataset.col) === col);
      });
      document.querySelectorAll(".row-hint").forEach((hint) => {
        hint.classList.toggle("active", Number(hint.dataset.rowHint) === row);
      });
      document.querySelectorAll(".col-hint").forEach((hint) => {
        hint.classList.toggle("active", Number(hint.dataset.colHint) === col);
      });
    }

    function clearHover() {
      document.querySelectorAll(".row-hover, .col-hover, .hint.active").forEach((node) => {
        node.classList.remove("row-hover", "col-hover", "active");
      });
    }

    function renderPreview() {
      els.preview.innerHTML = "";
      els.preview.style.gridTemplateColumns = "repeat(" + state.cols + ", 1fr)";
      els.preview.style.gridTemplateRows = "repeat(" + state.rows + ", 1fr)";
      els.preview.style.aspectRatio = state.cols + " / " + state.rows;
      for (let r = 0; r < state.rows; r += 1) {
        for (let c = 0; c < state.cols; c += 1) {
          const pixel = document.createElement("span");
          pixel.className = "preview-cell";
          pixel.classList.toggle("filled", state.cells[r][c] === 1);
          els.preview.appendChild(pixel);
        }
      }
    }

    function updateMeta() {
      let filled = 0;
      let marked = 0;
      state.cells.forEach((row) => row.forEach((value) => {
        if (value === 1) filled += 1;
        if (value === -1) marked += 1;
      }));
      els.sizeText.textContent = "크기 " + state.rows + " x " + state.cols;
      els.filledText.textContent = "채움 " + filled + "칸";
      els.markedText.textContent = "X " + marked + "칸";
      els.hintText.textContent = "힌트 " + (state.rows + state.cols) + "줄";
    }

    function updateExport() {
      els.exportText.value = JSON.stringify(buildPuzzle(), null, 2);
    }

    function resizeGrid() {
      const nextRows = clampSize(els.rows.value);
      const nextCols = clampSize(els.cols.value);
      const next = blankCells(nextRows, nextCols);
      for (let r = 0; r < Math.min(state.rows, nextRows); r += 1) {
        for (let c = 0; c < Math.min(state.cols, nextCols); c += 1) {
          next[r][c] = state.cells[r][c];
        }
      }
      state.rows = nextRows;
      state.cols = nextCols;
      state.cells = next;
      afterChange("크기 변경됨");
    }

    function clearMarks() {
      state.cells = state.cells.map((row) => row.map((value) => value === -1 ? 0 : value));
      afterChange("X 표시 삭제됨");
    }

    function freshPuzzle() {
      if (!window.confirm("현재 편집 내용을 지우고 15 x 15 새 퍼즐을 시작할까?")) return;
      state.rows = 15;
      state.cols = 15;
      state.cells = blankCells(15, 15);
      state.questions = [];
      els.title.value = "새 퍼즐";
      els.id.value = "custom-01";
      els.image.value = "";
      afterChange("새 퍼즐");
    }

    function saveDraft(showStatus) {
      const payload = {
        version: 1,
        saved_at: new Date().toISOString(),
        puzzle: buildPuzzle(),
        cells: state.cells
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      if (showStatus) setStatus("브라우저에 저장됨");
    }

    function loadDraft() {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        setStatus("저장본 없음");
        return;
      }
      try {
        const payload = JSON.parse(raw);
        loadPuzzleObject(payload.puzzle, payload.cells);
        setStatus("저장본 불러옴");
      } catch (error) {
        setStatus("저장본 오류");
      }
    }

    function validatePuzzle(puzzle) {
      if (!puzzle || !Array.isArray(puzzle.size) || puzzle.size.length !== 2) {
        throw new Error("size 배열이 필요하다.");
      }
      const rows = clampSize(puzzle.size[0]);
      const cols = clampSize(puzzle.size[1]);
      if (!Array.isArray(puzzle.solution) || puzzle.solution.length !== rows) {
        throw new Error("solution 행 수가 size와 맞지 않는다.");
      }
      puzzle.solution.forEach((row) => {
        if (!Array.isArray(row) || row.length !== cols) {
          throw new Error("solution 열 수가 size와 맞지 않는다.");
        }
      });
      return { rows, cols };
    }

    function loadPuzzleObject(puzzle, savedCells) {
      const size = validatePuzzle(puzzle);
      state.rows = size.rows;
      state.cols = size.cols;
      state.questions = Array.isArray(puzzle.questions) ? puzzle.questions : [];
      els.title.value = puzzle.title || "가져온 퍼즐";
      els.id.value = sanitizeId(puzzle.id || "imported-01");
      els.image.value = puzzle.solution_image || "";
      if (Array.isArray(savedCells) && savedCells.length === state.rows) {
        state.cells = savedCells.map((row) => row.slice(0, state.cols).map((value) => value === 1 ? 1 : value === -1 ? -1 : 0));
      } else {
        state.cells = puzzle.solution.map((row) => row.map((value) => value === 1 ? 1 : 0));
      }
      render();
      saveDraft(false);
    }

    function importFromText(text) {
      try {
        const puzzle = JSON.parse(text);
        loadPuzzleObject(puzzle);
        setStatus("JSON 가져옴");
      } catch (error) {
        setStatus("가져오기 실패: " + error.message);
      }
    }

    function importFromFile(file) {
      if (!file) return;
      const reader = new window.FileReader();
      reader.addEventListener("load", () => {
        els.importText.value = String(reader.result || "");
        importFromText(els.importText.value);
      });
      reader.readAsText(file);
    }

    function copyExport() {
      updateExport();
      navigator.clipboard?.writeText(els.exportText.value).then(() => {
        setStatus("JSON 복사됨");
      }).catch(() => {
        els.exportText.focus();
        els.exportText.select();
        setStatus("텍스트를 선택함");
      });
    }

    function setStatus(message) {
      els.status.textContent = message;
    }

    function bindEvents() {
      els.resize.addEventListener("click", resizeGrid);
      els.save.addEventListener("click", () => saveDraft(true));
      els.load.addEventListener("click", loadDraft);
      els.clearMarks.addEventListener("click", clearMarks);
      els.fresh.addEventListener("click", freshPuzzle);
      els.file.addEventListener("change", () => importFromFile(els.file.files[0]));
      els.importButton.addEventListener("click", () => importFromText(els.importText.value));
      els.exportButton.addEventListener("click", () => {
        updateExport();
        saveDraft(false);
        setStatus("JSON 갱신됨");
      });
      els.copy.addEventListener("click", copyExport);
      [els.title, els.id, els.image].forEach((input) => {
        input.addEventListener("input", () => {
          updateExport();
          saveDraft(false);
        });
      });
    }

    bindEvents();
    state.cells = blankCells(state.rows, state.cols);
    render();
    if (localStorage.getItem(STORAGE_KEY)) {
      setStatus("저장본 있음");
    }
