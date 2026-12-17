import { useMemo } from "react";
import { HIRE_STATUS, MILESTONE_STATUS, TASK_STATUS, labelOf } from "../labels";
import { useApi } from "./useApi";

export function useInbox(role) {
  const needsWork = role === "company" || role === "mentor" || role === "student";
  const contracts = useApi("/contracts/", { enabled: needsWork });
  const enrollments = useApi("/enrollments/", { enabled: needsWork });
  const requests = useApi("/training-requests/", { enabled: role === "company" });
  const disputes = useApi("/disputes/", { enabled: role === "admin" });
  const cancellations = useApi("/cancel-requests/?status=pending", { enabled: role === "admin" });
  const documents = useApi("/documents/?pending_me=1", { enabled: needsWork });

  const items = useMemo(() => {
    const contractList = contracts.data || [];
    const enrollmentList = enrollments.data || [];
    const next = [];

    if (role === "company") {
      contractList.forEach((contract) => {
        if (contract.status !== "active") return;
        (contract.milestones || [])
          .filter((milestone) => milestone.status === "submitted")
          .forEach((milestone) => {
            next.push({
              id: `m-${milestone.id}`,
              title: `Подтвердить этап: ${milestone.title}`,
              text: `${contract.request_title} · ${milestone.amount} · ${labelOf(MILESTONE_STATUS, milestone.status)}`,
              to: `/company/contracts/${contract.id}`,
            });
          });
      });
      enrollmentList
        .filter((enrollment) => enrollment.status === "active" && ["ready", "interview", "offered"].includes(enrollment.hire_status))
        .forEach((enrollment) => {
          next.push({
            id: `e-${enrollment.id}`,
            title: `Решение по кандидату: ${enrollment.student_name}`,
            text: labelOf(HIRE_STATUS, enrollment.hire_status),
            to: "/company/candidates",
          });
        });
      (requests.data || [])
        .filter((request) => request.status === "open")
        .forEach((request) => {
          next.push({
            id: `r-${request.id}`,
            title: `Открытый запрос: ${request.title}`,
            text: "Можно подобрать ментора",
            to: `/company/requests/${request.id}`,
          });
        });
    }

    if (role === "mentor") {
      enrollmentList.filter((enrollment) => enrollment.status === "active").forEach((enrollment) => {
        (enrollment.tasks || [])
          .filter((task) => task.status === "submitted")
          .forEach((task) => {
            next.push({
              id: `t-${task.id}`,
              title: `Проверить: ${task.title}`,
              text: `${enrollment.student_name} · ${labelOf(TASK_STATUS, task.status)}`,
              to: `/mentor/enrollments/${enrollment.id}`,
            });
          });
      });
      contractList.filter((contract) => contract.status === "active").forEach((contract) => {
        (contract.milestones || [])
          .filter((milestone) => milestone.status === "pending")
          .forEach((milestone) => {
            next.push({
              id: `ms-${milestone.id}`,
              title: `Сдать этап: ${milestone.title}`,
              text: contract.request_title,
              to: `/mentor/contracts/${contract.id}`,
            });
          });
      });
    }

    if (role === "student") {
      enrollmentList.filter((enrollment) => enrollment.status === "active").forEach((enrollment) => {
        (enrollment.tasks || [])
          .filter((task) => ["todo", "in_progress", "revision"].includes(task.status))
          .forEach((task) => {
            next.push({
              id: `st-${task.id}`,
              title: task.title,
              text: `${enrollment.request_title} · ${labelOf(TASK_STATUS, task.status)}`,
              to: `/student/enrollments/${enrollment.id}`,
            });
          });
      });
    }

    if (needsWork) {
      (documents.data || []).forEach((document) => {
        next.push({
          id: `doc-${document.id}`,
          title: `Подписать: ${document.title}`,
          text: document.doc_type_label,
          to: `/${role}/documents/${document.id}`,
        });
      });
    }

    if (role === "admin") {
      (disputes.data || [])
        .filter((dispute) => dispute.status === "open")
        .forEach((dispute) => {
          next.push({
            id: `d-${dispute.id}`,
            title: `Открытый спор #${dispute.id}`,
            text: dispute.reason,
            to: `/admin/disputes/${dispute.id}`,
          });
        });
      (cancellations.data || []).forEach((item) => {
        next.push({
          id: `c-${item.id}`,
          title: `Отмена: ${item.contract_title}`,
          text: item.reason,
          to: `/admin/cancellations/${item.id}`,
        });
      });
    }

    return next;
  }, [role, contracts.data, enrollments.data, requests.data, disputes.data, cancellations.data, documents.data]);

  const loading =
    (needsWork && (contracts.loading || enrollments.loading)) ||
    (role === "company" && requests.loading) ||
    (role === "admin" && (disputes.loading || cancellations.loading)) ||
    (needsWork && documents.loading);
  const error = contracts.error || enrollments.error || requests.error || disputes.error || cancellations.error || documents.error;

  function reload() {
    contracts.reload();
    enrollments.reload();
    requests.reload();
    disputes.reload();
    cancellations.reload();
    documents.reload();
  }

  return { items, loading, error, reload };
}
