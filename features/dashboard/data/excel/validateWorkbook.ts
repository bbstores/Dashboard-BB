import {
  DASHBOARD_SHEET_ALIASES,
  DASHBOARD_SHEETS,
  FEEDBACK_REQUIRED_HEADERS,
  NORM_REQUIRED_HEADERS,
  POSTING_NORM_REQUIRED_HEADERS,
  PUBLICATION_REQUIRED_HEADERS,
  TASK_REQUIRED_HEADERS,
} from "./workbookSchema";
import { missingHeaders } from "./worksheetUtils";

export type DashboardWorksheets = {
  taskSheet: import("exceljs").Worksheet;
  feedbackSheet: import("exceljs").Worksheet;
  publicationSheet?: import("exceljs").Worksheet;
  postingNormSheet?: import("exceljs").Worksheet;
  normSheet?: import("exceljs").Worksheet;
  costSheet?: import("exceljs").Worksheet;
  collectionSheet?: import("exceljs").Worksheet;
  productSheet?: import("exceljs").Worksheet;
  shootSheet?: import("exceljs").Worksheet;
  shootSessionSheet?: import("exceljs").Worksheet;
  holidaySheet?: import("exceljs").Worksheet;
};

export class WorkbookValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WorkbookValidationError";
  }
}

type SheetKey = keyof typeof DASHBOARD_SHEETS;

/** Tìm sheet theo tên hiện tại, rồi tới tên cũ trước khi Base đánh số lại. */
function findSheet(workbook: import("exceljs").Workbook, key: SheetKey) {
  for (const name of [
    DASHBOARD_SHEETS[key],
    ...(DASHBOARD_SHEET_ALIASES[key] ?? []),
  ]) {
    const sheet = workbook.getWorksheet(name);
    if (sheet) return sheet;
  }
  return undefined;
}

function requireSheet(workbook: import("exceljs").Workbook, key: SheetKey) {
  const sheet = findSheet(workbook, key);
  if (!sheet) {
    throw new WorkbookValidationError(
      `Không tìm thấy sheet bắt buộc '${DASHBOARD_SHEETS[key]}'.`,
    );
  }
  return sheet;
}

function validateRequiredHeaders(
  sheet: import("exceljs").Worksheet,
  requiredHeaders: readonly string[],
) {
  const missing = missingHeaders(sheet, requiredHeaders);
  if (missing.length) {
    throw new WorkbookValidationError(
      `Sheet '${sheet.name}' thiếu cột bắt buộc: ${missing.join(", ")}.`,
    );
  }
}

export function validateDashboardWorkbook(
  workbook: import("exceljs").Workbook,
): DashboardWorksheets {
  const taskSheet = requireSheet(workbook, "tasks");
  const feedbackSheet = requireSheet(workbook, "feedback");
  const publicationSheet = findSheet(workbook, "publications");
  const postingNormSheet = findSheet(workbook, "postingNorms");
  const normSheet = findSheet(workbook, "norms");
  const costSheet = findSheet(workbook, "costs");
  const collectionSheet = findSheet(workbook, "collections");
  const productSheet = findSheet(workbook, "products");
  const shootSheet = findSheet(workbook, "shoots");
  const holidaySheet = findSheet(workbook, "holidays");

  validateRequiredHeaders(taskSheet, TASK_REQUIRED_HEADERS);
  validateRequiredHeaders(feedbackSheet, FEEDBACK_REQUIRED_HEADERS);
  if (publicationSheet) {
    validateRequiredHeaders(
      publicationSheet,
      PUBLICATION_REQUIRED_HEADERS,
    );
  }
  if (postingNormSheet) {
    validateRequiredHeaders(
      postingNormSheet,
      POSTING_NORM_REQUIRED_HEADERS,
    );
  }
  if (normSheet) {
    validateRequiredHeaders(normSheet, NORM_REQUIRED_HEADERS);
  }
  return {
    taskSheet,
    feedbackSheet,
    publicationSheet,
    postingNormSheet,
    normSheet,
    costSheet,
    collectionSheet,
    productSheet,
    shootSheet,
    shootSessionSheet: shootSheet,
    holidaySheet,
  };
}
