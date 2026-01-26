// ===== DATA & STATE =====
const dataEl = document.getElementById("data");
const projectId = dataEl.getAttribute("data-project-id");
const scenarioId = dataEl.getAttribute("data-scenario-id");
const advancedSeating = dataEl.getAttribute("data-advanced-seating");
const projectName = dataEl.getAttribute("data-project-name");
const scenarioName = dataEl.getAttribute("data-scenario-name");

let departments = JSON.parse(dataEl.getAttribute("data-departments"));

// Page state
let currentFilter = 'all';
let currentSort = 'alpha-asc';
let directEntryMode = false;

// Modal DOM references
const departmentModalElement = document.getElementById("customizeDepartmentModal");
const departmentModal = new bootstrap.Modal(departmentModalElement);
const insertDepartmentName = document.getElementById("insertDepartmentName");

const planningHeadcount = document.getElementById("planningHeadcount");
const percentAssigned = document.getElementById("percentAssigned");
const assignedPopulation = document.getElementById("assignedPopulation");
const unassignedPopulation = document.getElementById("unassignedPopulation");
const sharingRatio = document.getElementById("sharingRatio");
const totalAssignedSeats = document.getElementById("totalAssignedSeats");
const totalUnassignedSeats = document.getElementById("totalUnassignedSeats");
const defaultOffice = document.getElementById("defaultOffice");
const percentAssignedOffices = document.getElementById("percentAssignedOffices");
const percentUnassignedOffices = document.getElementById("percentUnassignedOffices");
const defaultWorkstation = document.getElementById("defaultWorkstation");
const percentAssignedWorkstations = document.getElementById("percentAssignedWorkstations");
const percentUnassignedWorkstations = document.getElementById("percentUnassignedWorkstations");
const assignedOfficeCount = document.getElementById("assignedOfficeCount");
const unassignedOfficeCount = document.getElementById("unassignedOfficeCount");
const assignedWorkstationCount = document.getElementById("assignedWorkstationCount");
const unassignedWorkstationCount = document.getElementById("unassignedWorkstationCount");

const resetDepartmentButton = document.getElementById("resetDepartmentButton");
const saveDepartmentButton = document.getElementById("saveDepartmentButton");
const backToDefaultButton = document.getElementById("backToDefaultButton");

const pageId = "headcountSeatsByGroup";

// Breadcrumb URLs
const projectUrl = `/user/projects/${projectId}`;
const headcountUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount`;
const seatsUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/seats`;
const assumptionsUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/assumptions`;
const programUrl = `/user/projects/${projectId}/scenarios/${scenarioId}/headcount/program`;


// ===== GROUPING LOGIC =====
function groupDepartmentsByName(depts) {
  const groups = {};
  for (const dept of depts) {
    const key = dept.name;
    if (!groups[key]) {
      groups[key] = {
        name: key,
        roles: [],
        totalHeadcount: 0,
        hasCustom: false,
        hasDefault: false
      };
    }
    groups[key].roles.push(dept);
    groups[key].totalHeadcount += dept.planningHeadcount;
    if (dept.individualWorkSeating.useDefault) {
      groups[key].hasDefault = true;
    } else {
      groups[key].hasCustom = true;
    }
  }
  return Object.values(groups);
}

// ===== FILTERING =====
function filterGroups(groups, filter) {
  if (filter === 'all') return groups;
  if (filter === 'default') return groups.filter(g => g.hasDefault);
  if (filter === 'custom') return groups.filter(g => g.hasCustom);
  return groups;
}

// ===== SORTING =====
function sortGroups(groups, sortKey) {
  const sorted = [...groups];
  switch (sortKey) {
    case 'alpha-asc': return sorted.sort((a, b) => a.name.localeCompare(b.name));
    case 'alpha-desc': return sorted.sort((a, b) => b.name.localeCompare(a.name));
    case 'hc-desc': return sorted.sort((a, b) => b.totalHeadcount - a.totalHeadcount);
    case 'hc-asc': return sorted.sort((a, b) => a.totalHeadcount - b.totalHeadcount);
    default: return sorted;
  }
}

// ===== SEATING SUMMARY =====
function getSeatingOneLiner(dept) {
  const pct = dept.individualWorkSeating.percentAssigned;
  const dsr = dept.individualWorkSeating.dsr;
  if (pct === 100) return '100% Assigned';
  if (pct === 0) return `100% Sharing @ ${dsr}`;
  return `${pct}% Asgn | ${100 - pct}% Sharing @ ${dsr}`;
}

function getTotalSeats(dept) {
  return (dept.seats.workstations.assigned || 0) +
         (dept.seats.offices.assigned || 0) +
         (dept.seats.workstations.shared || 0) +
         (dept.seats.offices.shared || 0);
}

// ===== RENDERING =====
function renderGrid() {
  const grid = document.getElementById('departmentsGrid');
  const groups = groupDepartmentsByName(departments);
  const filtered = filterGroups(groups, currentFilter);
  const sorted = sortGroups(filtered, currentSort);

  grid.innerHTML = '';

  if (sorted.length === 0) {
    grid.innerHTML = '<div class="sbg-empty-state">No departments match this filter.</div>';
    return;
  }

  for (const group of sorted) {
    grid.appendChild(createCard(group));
  }
}

function createCard(group) {
  const card = document.createElement('div');
  card.className = 'sbg-card';

  const isMultiRole = group.roles.length > 1;
  if (!isMultiRole) {
    card.classList.add('single-role');
  }

  // Status determination
  let statusClass = 'default';
  let statusText = 'Default';
  if (group.hasCustom && group.hasDefault) {
    statusClass = 'mixed';
    statusText = 'Mixed';
  } else if (group.hasCustom) {
    statusClass = 'custom';
    statusText = 'Custom';
  }

  // Header
  const header = document.createElement('div');
  header.className = 'sbg-card-header';
  header.innerHTML = `
    <div>
      <h5 class="sbg-card-title">${escapeHtml(group.name)}</h5>
    </div>
    <div class="sbg-card-header-right">
      <span class="sbg-hc-badge">
        <i class="fa-regular fa-user"></i>
        ${group.totalHeadcount.toLocaleString()}
      </span>
      <span class="sbg-status-pill ${statusClass}">${statusText}</span>
    </div>
  `;
  card.appendChild(header);

  // Body
  const body = document.createElement('div');
  body.className = 'sbg-card-body';

  if (!isMultiRole) {
    // Single role - show seating summary and total seats
    const dept = group.roles[0];
    const totalSeats = getTotalSeats(dept);
    body.innerHTML = `
      <div class="sbg-single-role-content">
        <span class="sbg-seat-pill">${totalSeats} seats</span>
        <span class="sbg-seat-pill">${dept.seats.workstations.assigned + dept.seats.workstations.shared} wks</span>
        <span class="sbg-seat-pill">${dept.seats.offices.assigned + dept.seats.offices.shared} off</span>
      </div>
      <div class="sbg-seating-summary mt-1">${getSeatingOneLiner(dept)}</div>
    `;
    card.addEventListener('click', () => {
      openEditModal(dept._id, dept.name);
    });
  } else {
    // Multi-role
    const VISIBLE_LIMIT = 2;
    const visibleRoles = group.roles.slice(0, VISIBLE_LIMIT);
    const hiddenRoles = group.roles.slice(VISIBLE_LIMIT);

    let rolesHtml = visibleRoles.map(r => createRoleRowHtml(r)).join('');

    if (hiddenRoles.length > 0) {
      const hiddenHtml = hiddenRoles.map(r => createRoleRowHtml(r)).join('');
      rolesHtml += `
        <button type="button" class="sbg-expand-toggle" data-dept-name="${escapeHtml(group.name)}">
          ${hiddenRoles.length} more <i class="bi bi-chevron-down"></i>
        </button>
        <div class="sbg-roles-collapse" data-roles-for="${escapeHtml(group.name)}">
          ${hiddenHtml}
        </div>
      `;
    }

    body.innerHTML = rolesHtml;
  }

  card.appendChild(body);
  return card;
}

function createRoleRowHtml(dept) {
  const roleName = dept.role && dept.role.length > 0 ? dept.role : '(General)';
  const statusClass = dept.individualWorkSeating.useDefault ? 'default' : 'custom';
  const statusText = dept.individualWorkSeating.useDefault ? 'Def' : 'Cust';

  return `
    <div class="sbg-role-row">
      <div class="sbg-role-info">
        <span class="sbg-role-name">${escapeHtml(roleName)}</span>
        <span class="sbg-role-hc">${dept.planningHeadcount}</span>
        <span class="sbg-status-pill ${statusClass} sbg-role-status">${statusText}</span>
        <div class="sbg-role-seating">${getSeatingOneLiner(dept)}</div>
      </div>
      <button type="button" class="sbg-edit-btn" data-dept-id="${dept._id}" data-dept-name="${escapeHtml(dept.name)}${dept.role ? ' (' + escapeHtml(dept.role) + ')' : ''}">
        <i class="fa-regular fa-pen-to-square"></i>
      </button>
    </div>
  `;
}

function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
}


// ===== MODAL LOGIC =====
function openEditModal(deptId, deptName) {
  showAlert("Loading department data...", "primary", true);
  departmentModalElement.setAttribute('data-department-id', deptId);
  getDepartmentModalInfo(deptId).then(() => {
    insertDepartmentName.innerText = deptName;
    showAlert("", "success", false, true); // dismiss loading alert
    calculateSeatTotals();
    populateExplainer();
    updateCountDisplays();
    updateColumnTotals();
    updateDsrVisibility();
    updateAssignmentExplainer();
    updateDsrExplainer();
    updateSharedMath();

    // Apply mode
    applyMode(directEntryMode ? 'direct' : 'percent');

    departmentModal.show();
  });
}

// ===== CASCADE CALCULATION FUNCTIONS (PRESERVED) =====

const headcountOrAssignmentChange = () => {
  calculateSubpopulations();
  calculateSeatCounts();
  calculateSeatTotals();
  populateExplainer();
  updateCountDisplays();
  updateColumnTotals();
  updateDsrVisibility();
  updateAssignmentExplainer();
  updateDsrExplainer();
  updateSharedMath();

  flashGreen(planningHeadcount);
  flashGreen(percentAssigned);
  flashGreen(assignedPopulation.parentElement);
  flashGreen(unassignedPopulation.parentElement);
  flashGreen(document.getElementById("totalAssignedDisplay"));
  flashGreen(document.getElementById("totalSharedDisplay"));
  flashGreen(assignedWorkstationCount);
  flashGreen(assignedOfficeCount);
  flashGreen(unassignedWorkstationCount);
  flashGreen(unassignedOfficeCount);
}

const updateDsrVisibility = () => {
  const dsrRow = document.getElementById("dsrRow");
  const dsrExplainer = document.getElementById("dsrExplainer");
  const show = Number(percentAssigned.value) < 100;
  if (dsrRow) dsrRow.style.display = show ? 'flex' : 'none';
  if (dsrExplainer) dsrExplainer.style.display = show ? 'block' : 'none';
}

const subpopulationChange = () => {
  calculateSeatCounts();
  calculateSeatTotals();
  populateExplainer();
  updateCountDisplays();
  updateColumnTotals();
  updateSharedMath();
  makeGrey(planningHeadcount);
  makeGrey(percentAssigned);
}

const dsrChange = () => {
  calculateSeatCounts();
  calculateSeatTotals();
  populateExplainer();
  updateCountDisplays();
  updateColumnTotals();
  updateDsrExplainer();
  updateSharedMath();
  flashGreen(document.getElementById("totalSharedDisplay"));
  flashGreen(unassignedOfficeCount);
  flashGreen(unassignedWorkstationCount);
}

const countChange = () => {
  calculateSeatTotals();
  updateCountDisplays();
  updateColumnTotals();

  // Back-solve: infer % assigned and DSR from manual counts
  const hc = Number(planningHeadcount.value) || 0;
  const totalAssigned = Number(totalAssignedSeats.value) || 0;
  const totalShared = Number(totalUnassignedSeats.value) || 0;

  if (hc > 0) {
    // Assigned seats = assigned population (1:1 ratio)
    const inferredPctAssigned = Math.min(Math.round(totalAssigned / hc * 100), 100);
    percentAssigned.value = inferredPctAssigned;

    // Update subpopulations
    const assignedPop = Math.round(hc * inferredPctAssigned / 100);
    const sharedPop = hc - assignedPop;
    assignedPopulation.innerText = assignedPop;
    unassignedPopulation.innerText = sharedPop;

    // Back-solve DSR: sharedPop / sharedSeats (round to hundredth, never below 1)
    if (totalShared > 0 && sharedPop > 0) {
      const inferredDsr = Math.max(1, Math.round((sharedPop / totalShared) * 100) / 100);
      sharingRatio.value = inferredDsr;
    } else if (totalShared === 0 && sharedPop === 0) {
      sharingRatio.value = 1;
    } else if (totalShared > 0 && sharedPop === 0) {
      sharingRatio.value = 1;
    }

    // Back-solve office/workstation percentages
    if (totalAssigned > 0) {
      const aOff = Number(assignedOfficeCount.value) || 0;
      percentAssignedOffices.value = Math.round(aOff / totalAssigned * 100);
      percentAssignedWorkstations.value = 100 - Number(percentAssignedOffices.value);
    }
    if (totalShared > 0) {
      const uOff = Number(unassignedOfficeCount.value) || 0;
      percentUnassignedOffices.value = Math.round(uOff / totalShared * 100);
      percentUnassignedWorkstations.value = 100 - Number(percentUnassignedOffices.value);
    }
  }

  updateAssignmentExplainer();
  updateDsrExplainer();
  updateSharedMath();
  checkHeadcountWarning();
}

const checkHeadcountWarning = () => {
  const hc = Number(planningHeadcount.value) || 0;
  const totalAssigned = Number(totalAssignedSeats.value) || 0;
  const warningEl = document.getElementById("hcWarning");
  const warningText = document.getElementById("hcWarningText");
  if (!warningEl || !warningText) return;

  if (totalAssigned > hc && hc > 0) {
    warningText.innerText = `Assigned seats (${totalAssigned}) exceed planning headcount (${hc}). Consider increasing headcount.`;
    warningEl.style.display = "flex";
  } else {
    warningEl.style.display = "none";
  }
}

const calculateSubpopulations = () => {
  const hc = Number(planningHeadcount.value);
  const pct = Number(percentAssigned.value) || 0; // treat blank as 0
  const assigned = Math.round(hc * pct / 100);
  const unassigned = hc - assigned;
  assignedPopulation.innerText = assigned;
  unassignedPopulation.innerText = unassigned;
}

const calculateSeatCounts = () => {
  const pctAssigned = Number(percentAssigned.value) || 0; // treat blank as 0
  const assignedPop = Math.round(Number(planningHeadcount.value) * pctAssigned / 100);
  const unassignedPop = Number(planningHeadcount.value) - assignedPop;
  const dsr = Number(sharingRatio.value) || 1;
  const sharedSeats = Math.round(unassignedPop / dsr);

  const pctAssignedOff = Number(percentAssignedOffices.value) || 0;
  const pctUnassignedOff = Number(percentUnassignedOffices.value) || 0;

  const countAssignedOffices = Math.round(assignedPop * pctAssignedOff / 100);
  const countAssignedWorkstations = assignedPop - countAssignedOffices;
  const countUnassignedOffices = Math.round(sharedSeats * pctUnassignedOff / 100);
  const countUnassignedWorkstations = sharedSeats - countUnassignedOffices;

  assignedOfficeCount.value = countAssignedOffices;
  assignedWorkstationCount.value = countAssignedWorkstations;
  unassignedOfficeCount.value = countUnassignedOffices;
  unassignedWorkstationCount.value = countUnassignedWorkstations;
}

const calculateSeatTotals = () => {
  const aOff = Number(assignedOfficeCount.value) || 0;
  const uOff = Number(unassignedOfficeCount.value) || 0;
  const aWks = Number(assignedWorkstationCount.value) || 0;
  const uWks = Number(unassignedWorkstationCount.value) || 0;

  totalAssignedSeats.value = aOff + aWks;
  totalUnassignedSeats.value = uOff + uWks;

  document.getElementById("totalOffices").innerText = aOff + uOff;
  document.getElementById("totalWorkstations").innerText = aWks + uWks;
  document.getElementById("totalSeatsModal").innerText = aOff + uOff + aWks + uWks;
}

const updateColumnTotals = () => {
  const totalAssignedDisplay = document.getElementById("totalAssignedDisplay");
  const totalSharedDisplay = document.getElementById("totalSharedDisplay");
  if (totalAssignedDisplay) totalAssignedDisplay.innerText = totalAssignedSeats.value;
  if (totalSharedDisplay) totalSharedDisplay.innerText = totalUnassignedSeats.value;
}

const updateCountDisplays = () => {
  const aOffD = document.getElementById("assignedOfficeCountDisplay");
  const aWksD = document.getElementById("assignedWorkstationCountDisplay");
  const uOffD = document.getElementById("unassignedOfficeCountDisplay");
  const uWksD = document.getElementById("unassignedWorkstationCountDisplay");
  if (aOffD) aOffD.innerText = `= ${assignedOfficeCount.value}`;
  if (aWksD) aWksD.innerText = `= ${assignedWorkstationCount.value}`;
  if (uOffD) uOffD.innerText = `= ${unassignedOfficeCount.value}`;
  if (uWksD) uWksD.innerText = `= ${unassignedWorkstationCount.value}`;
}

// Explainer texts
const updateAssignmentExplainer = () => {
  const el = document.getElementById("assignmentExplainer");
  if (!el) return;
  const pct = Number(percentAssigned.value) || 0;
  const hc = Number(planningHeadcount.value) || 0;
  const assigned = Math.round(hc * pct / 100);
  const shared = hc - assigned;
  if (pct === 100) {
    el.innerText = `Everyone gets their own seat (${assigned} seats for ${assigned} people).`;
  } else if (pct === 0) {
    el.innerText = `Nobody has an assigned seat. All ${hc} people share seats.`;
  } else {
    el.innerText = `${assigned} people get assigned seats. ${shared} people share desks.`;
  }
}

const updateDsrExplainer = () => {
  const el = document.getElementById("dsrExplainer");
  if (!el) return;
  const pct = Number(percentAssigned.value) || 0;
  const hc = Number(planningHeadcount.value) || 0;
  const assigned = Math.round(hc * pct / 100);
  const shared = hc - assigned;
  const dsr = Number(sharingRatio.value) || 1;
  const sharedSeats = Math.round(shared / dsr);
  if (pct >= 100) {
    el.innerText = '';
  } else {
    el.innerText = `${shared} sharing people \u00F7 ${dsr} ratio = ${sharedSeats} shared seats needed.`;
  }
}

const updateSharedMath = () => {
  const el = document.getElementById("sharedMathExplainer");
  if (!el) return;
  const pct = Number(percentAssigned.value) || 0;
  const hc = Number(planningHeadcount.value) || 0;
  const assigned = Math.round(hc * pct / 100);
  const shared = hc - assigned;
  const dsr = Number(sharingRatio.value) || 1;
  const sharedSeats = Math.round(shared / dsr);
  if (shared === 0) {
    el.innerText = '';
  } else {
    el.innerText = `${shared} \u00F7 ${dsr} = ${sharedSeats} seats`;
  }
}

// Balance functions
const balanceAssignedCompositionOfficeToWorkstation = (percentOffice) => {
  percentAssignedWorkstations.value = 100 - percentOffice;
  calculateSeatCounts();
  flashGreen(percentAssignedWorkstations);
  flashGreen(assignedOfficeCount);
  flashGreen(assignedWorkstationCount);
  calculateSeatTotals();
  populateExplainer();
  updateCountDisplays();
  updateColumnTotals();
}

const balanceAssignedCompositionWorkstationToOffice = (percentWorkstation) => {
  percentAssignedOffices.value = 100 - percentWorkstation;
  calculateSeatCounts();
  flashGreen(percentAssignedOffices);
  flashGreen(assignedOfficeCount);
  flashGreen(assignedWorkstationCount);
  calculateSeatTotals();
  populateExplainer();
  updateCountDisplays();
  updateColumnTotals();
}

const balanceUnassignedCompositionOfficeToWorkstation = (percentOffice) => {
  percentUnassignedWorkstations.value = 100 - percentOffice;
  calculateSeatCounts();
  flashGreen(percentUnassignedWorkstations);
  flashGreen(unassignedOfficeCount);
  flashGreen(unassignedWorkstationCount);
  calculateSeatTotals();
  populateExplainer();
  updateCountDisplays();
  updateColumnTotals();
}

const balanceUnassignedCompositionWorkstationToOffice = (percentWorkstation) => {
  percentUnassignedOffices.value = 100 - percentWorkstation;
  calculateSeatCounts();
  flashGreen(percentUnassignedOffices);
  flashGreen(unassignedOfficeCount);
  flashGreen(unassignedWorkstationCount);
  calculateSeatTotals();
  populateExplainer();
  updateCountDisplays();
  updateColumnTotals();
}

const populateExplainer = () => {
  const pctAssigned = Number(percentAssigned.value) || 0;
  const pctUnassigned = 100 - pctAssigned;

  const el = (id) => document.getElementById(id);
  el("explainerAssigned").innerText = pctAssigned;
  el("explainerUnassigned").innerText = pctUnassigned;
  el("explainerAssignedPercentOffice").innerText = percentAssignedOffices.value;
  el("explainerAssignedCountOffice").innerText = assignedOfficeCount.value;
  el("explainerAssignedPercentWorkstation").innerText = percentAssignedWorkstations.value;
  el("explainerAssignedCountWorkstation").innerText = assignedWorkstationCount.value;
  el("explainerSharingRatio").innerText = sharingRatio.value;
  el("explainerSharedSeats").innerText = totalUnassignedSeats.value;
  el("explainerUnassignedPercentOffice").innerText = percentUnassignedOffices.value;
  el("explainerUnassignedCountOffice").innerText = unassignedOfficeCount.value;
  el("explainerUnassignedPercentWorkstation").innerText = percentUnassignedWorkstations.value;
  el("explainerUnassignedCountWorkstation").innerText = unassignedWorkstationCount.value;
}

// Visual feedback - flash green with black text (class-based for colored column readability)
const flashGreen = (element) => {
  if (!element) return;
  element.classList.add('sbg-flash-green');
  setTimeout(() => {
    element.classList.remove('sbg-flash-green');
  }, 2000);
}

const makeGrey = (element) => {
  if (!element) return;
  element.style.backgroundColor = "#d3d3d3";
}

const makeWhite = (element) => {
  if (!element) return;
  element.style.backgroundColor = "";
}

const greyAll = () => {
  const fields = [planningHeadcount, percentAssigned, sharingRatio,
    percentAssignedOffices, percentUnassignedOffices,
    percentAssignedWorkstations, percentUnassignedWorkstations];
  fields.forEach(f => { if (f) f.style.backgroundColor = "#d3d3d3"; });
}

const removeGreyAll = () => {
  const fields = [planningHeadcount, percentAssigned, sharingRatio,
    percentAssignedOffices, percentUnassignedOffices,
    percentAssignedWorkstations, percentUnassignedWorkstations,
    assignedOfficeCount, unassignedOfficeCount, assignedWorkstationCount, unassignedWorkstationCount];
  fields.forEach(f => { if (f) f.style.backgroundColor = ""; });
}

// ===== MODE TOGGLE (By % / Direct Entry) =====
function applyMode(mode) {
  const percentSections = document.querySelectorAll('.sbg-percent-mode');
  const directSections = document.querySelectorAll('.sbg-direct-mode');
  const modeButtons = document.querySelectorAll('.sbg-mode-btn');

  if (mode === 'direct') {
    directEntryMode = true;
    percentSections.forEach(el => el.style.display = 'none');
    directSections.forEach(el => el.style.display = 'block');
    // Grey out formula fields
    [planningHeadcount, percentAssigned, sharingRatio].forEach(f => {
      if (f) { f.readOnly = true; f.classList.add('sbg-readonly'); }
    });
  } else {
    directEntryMode = false;
    percentSections.forEach(el => el.style.display = 'block');
    directSections.forEach(el => el.style.display = 'none');
    // Restore formula fields
    [planningHeadcount, percentAssigned, sharingRatio].forEach(f => {
      if (f) { f.readOnly = false; f.classList.remove('sbg-readonly'); }
    });
    removeGreyAll();
  }

  // Update toggle buttons
  modeButtons.forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-mode') === mode);
  });
}


// ===== API CALLS =====

const getDepartmentModalInfo = async (departmentId) => {
  const url = `/user/projects/${projectId}/scenarios/${scenarioId}/departments/${departmentId}`;
  const response = await fetch(url, {
    method: 'GET',
    headers: { 'X-Requested-With': 'XMLHttpRequest' }
  });
  if (!response.ok) throw new Error('Failed to fetch department');
  const department = await response.json();

  planningHeadcount.value = department.planningHeadcount;
  percentAssigned.value = department.individualWorkSeating.percentAssigned;
  const assignedPeeps = Math.round(department.planningHeadcount * department.individualWorkSeating.percentAssigned / 100);
  assignedPopulation.innerText = assignedPeeps;
  unassignedPopulation.innerText = department.planningHeadcount - assignedPeeps;
  sharingRatio.value = department.individualWorkSeating.dsr;

  // Set dropdown selections
  const workstationId = department.individualWorkSeating.defaultWorkstation._id || department.individualWorkSeating.defaultWorkstation;
  const officeId = department.individualWorkSeating.defaultOffice._id || department.individualWorkSeating.defaultOffice;

  for (const option of defaultWorkstation.options) {
    option.selected = (option.value === workstationId);
  }
  for (const option of defaultOffice.options) {
    option.selected = (option.value === officeId);
  }

  percentAssignedOffices.value = department.individualWorkSeating.assignedPercentEnclosed;
  percentUnassignedOffices.value = department.individualWorkSeating.sharedPercentEnclosed;
  percentAssignedWorkstations.value = 100 - department.individualWorkSeating.assignedPercentEnclosed;
  percentUnassignedWorkstations.value = 100 - department.individualWorkSeating.sharedPercentEnclosed;

  assignedOfficeCount.value = department.seats.offices.assigned;
  unassignedOfficeCount.value = department.seats.offices.shared;
  assignedWorkstationCount.value = department.seats.workstations.assigned;
  unassignedWorkstationCount.value = department.seats.workstations.shared;

  totalAssignedSeats.value = department.seats.offices.assigned + department.seats.workstations.assigned;
  totalUnassignedSeats.value = department.seats.offices.shared + department.seats.workstations.shared;
}

const createPutObjects = () => {
  // Treat blank percentAssigned as 0
  const pctAssigned = Number(percentAssigned.value) || 0;
  return {
    planningHeadcount: planningHeadcount.value,
    defaultWorkstation: defaultWorkstation.value,
    defaultOffice: defaultOffice.value,
    individualWorkSeating: {
      useDefault: false,
      dsr: Number(sharingRatio.value) || 1,
      percentAssigned: pctAssigned,
      assignedPercentEnclosed: Number(percentAssignedOffices.value) || 0,
      sharedPercentEnclosed: Number(percentUnassignedOffices.value) || 0,
      defaultWorkstation: '',
      defaultOffice: ''
    },
    seats: {
      workstations: {
        assigned: Number(assignedWorkstationCount.value) || 0,
        shared: Number(unassignedWorkstationCount.value) || 0,
        total: (Number(assignedWorkstationCount.value) || 0) + (Number(unassignedWorkstationCount.value) || 0)
      },
      offices: {
        assigned: Number(assignedOfficeCount.value) || 0,
        shared: Number(unassignedOfficeCount.value) || 0,
        total: (Number(assignedOfficeCount.value) || 0) + (Number(unassignedOfficeCount.value) || 0)
      }
    }
  };
}

const updateDepartment = async (id, data) => {
  const url = `/user/projects/${projectId}/scenarios/${scenarioId}/customizeDepartment/${id}`;
  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest'
    },
    body: JSON.stringify({ data })
  });
  if (!response.ok) {
    showAlert('Error updating department', 'danger');
    throw new Error('Failed to update department');
  }
  return response.json();
}

const backToDefaultApi = async (id) => {
  const url = `/user/projects/${projectId}/scenarios/${scenarioId}/backToDefault/${id}`;
  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest'
    }
  });
  if (!response.ok) {
    showAlert('Error resetting department', 'danger');
    throw new Error('Failed to reset department');
  }
  return response.json();
}

const refreshDepartmentData = async (departmentId) => {
  const url = `/user/projects/${projectId}/scenarios/${scenarioId}/departments/${departmentId}`;
  const response = await fetch(url, {
    method: 'GET',
    headers: { 'X-Requested-With': 'XMLHttpRequest' }
  });
  if (!response.ok) throw new Error('Failed to fetch department');
  return response.json();
}

const updateLocalDepartment = (deptId, updatedDept) => {
  const idx = departments.findIndex(d => d._id === deptId);
  if (idx !== -1) {
    departments[idx] = {
      _id: updatedDept._id || deptId,
      name: updatedDept.name,
      role: updatedDept.role,
      planningHeadcount: updatedDept.planningHeadcount,
      individualWorkSeating: {
        useDefault: updatedDept.individualWorkSeating.useDefault,
        dsr: updatedDept.individualWorkSeating.dsr,
        percentAssigned: updatedDept.individualWorkSeating.percentAssigned,
        assignedPercentEnclosed: updatedDept.individualWorkSeating.assignedPercentEnclosed,
        sharedPercentEnclosed: updatedDept.individualWorkSeating.sharedPercentEnclosed,
        defaultWorkstation: updatedDept.individualWorkSeating.defaultWorkstation,
        defaultOffice: updatedDept.individualWorkSeating.defaultOffice
      },
      seats: updatedDept.seats
    };
  }
}

// ===== SAVE / RESET FLOWS =====

async function saveDepartment() {
  departmentModal.hide();
  showAlert('Updating department...', 'primary', true);
  const id = departmentModalElement.getAttribute("data-department-id");
  const data = createPutObjects();
  try {
    await updateDepartment(id, data);
    await updateSeatTotals();
    const updated = await refreshDepartmentData(id);
    updateLocalDepartment(id, updated);
    renderGrid();
    showAlert('Department updated', 'success');
  } catch (e) {
    showAlert('Error saving department', 'danger');
  }
}

async function handleBackToDefault() {
  departmentModal.hide();
  const id = departmentModalElement.getAttribute("data-department-id");
  showAlert('Resetting to default...', 'primary', true);
  try {
    await backToDefaultApi(id);
    await updateSeatTotals();
    const updated = await refreshDepartmentData(id);
    updateLocalDepartment(id, updated);
    renderGrid();
    showAlert('Department reset to default', 'success');
  } catch (e) {
    showAlert('Error resetting department', 'danger');
  }
}

async function handleReset() {
  const id = departmentModalElement.getAttribute("data-department-id");
  await getDepartmentModalInfo(id);
  calculateSeatTotals();
  populateExplainer();
  updateCountDisplays();
  updateColumnTotals();
  updateAssignmentExplainer();
  updateDsrExplainer();
  updateSharedMath();
  removeGreyAll();
  applyMode(directEntryMode ? 'direct' : 'percent');
}


// ===== SEAT TOTALS (PAGE SUMMARY) =====
const updateSeatTotals = async () => {
  try {
    const response = await fetch(`/user/projects/${projectId}/scenarios/${scenarioId}/getSeatInfo`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' }
    });
    if (!response.ok) throw new Error('Failed');
    const data = await response.json();
    updateSeatInformation(data.seats);
  } catch (e) {
    showAlert('Error updating seat totals', 'danger');
  }
}

function updateSeatInformation(seats) {
  document.getElementById("assignedWks").innerText = seats.assigned.workstations;
  document.getElementById("assignedOff").innerText = seats.assigned.offices;
  document.getElementById("assignedSeats").innerText = seats.assigned.total;
  document.getElementById("sharedWks").innerText = seats.shared.workstations;
  document.getElementById("sharedOff").innerText = seats.shared.offices;
  document.getElementById("sharedSeats").innerText = seats.shared.total;
  document.getElementById("totalSeats").innerText = seats.assigned.total + seats.shared.total;
}


// ===== ALERT UTILITY =====
const showAlert = (message, type, isLoading = false, dismiss = false) => {
  const alertPlaceholder = document.getElementById('alertPlaceholder');

  // Clear existing alerts
  while (alertPlaceholder.firstChild) {
    alertPlaceholder.removeChild(alertPlaceholder.firstChild);
  }

  // If dismiss-only call, just clear
  if (dismiss || (!message && !isLoading)) return;

  const alertEl = document.createElement('div');
  alertEl.className = `alert alert-${type} fade show`;
  alertEl.role = 'alert';
  alertEl.style.cssText = 'border-radius: 50rem; padding: 8px 20px; font-size: 0.85rem; box-shadow: 0 2px 8px rgba(0,0,0,0.1);';

  if (isLoading) {
    message += ` <div class="spinner-border spinner-border-sm" role="status"></div>`;
  }
  alertEl.innerHTML = message;
  alertPlaceholder.appendChild(alertEl);

  if (!isLoading) {
    setTimeout(() => { alertEl.remove(); }, 3000);
  }
};


// ===== EVENT LISTENERS =====
document.addEventListener("DOMContentLoaded", () => {
  // Breadcrumbs
  const projectNameSpan = document.getElementById("projectName");
  const scenarioNameSpan = document.getElementById("scenarioName");
  if (projectNameSpan) {
    projectNameSpan.innerText = projectName.slice(0, 12) + (projectName.length > 12 ? '...' : '');
  }
  if (scenarioNameSpan) {
    scenarioNameSpan.innerText = scenarioName.slice(0, 10) + (scenarioName.length > 10 ? '...' : '');
  }

  const crumbProject = document.getElementById("crumbProjectName");
  const crumbHeadcount = document.getElementById("crumbHeadcount");
  const crumbSeatAllocation = document.getElementById("crumbSeatAllocation");
  const crumbDesignAssumptions = document.getElementById("crumbDesignAssumptions");
  const crumbProgram = document.getElementById("crumbProgram");

  if (crumbProject) crumbProject.href = projectUrl;
  if (crumbHeadcount) crumbHeadcount.href = headcountUrl;
  if (crumbSeatAllocation) crumbSeatAllocation.href = seatsUrl;
  if (crumbDesignAssumptions) crumbDesignAssumptions.href = assumptionsUrl;
  if (crumbProgram) crumbProgram.href = programUrl;

  document.querySelectorAll(".breadcrumb").forEach(crumb => {
    crumb.classList.remove('d-none');
  });

  // Render the grid
  renderGrid();

  // Filter pills
  document.querySelectorAll('.sbg-filter-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('.sbg-filter-pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      currentFilter = pill.getAttribute('data-filter');
      renderGrid();
    });
  });

  // Sort select
  document.getElementById('sortSelect').addEventListener('change', (e) => {
    currentSort = e.target.value;
    renderGrid();
  });

  // Event delegation for grid (expand toggles & edit buttons)
  document.getElementById('departmentsGrid').addEventListener('click', (e) => {
    const toggle = e.target.closest('.sbg-expand-toggle');
    if (toggle) {
      e.stopPropagation();
      const name = toggle.getAttribute('data-dept-name');
      const rolesList = document.querySelector(`[data-roles-for="${name}"]`);
      if (rolesList) rolesList.classList.toggle('expanded');
      toggle.classList.toggle('expanded');
      return;
    }

    const editBtn = e.target.closest('.sbg-edit-btn');
    if (editBtn) {
      e.stopPropagation();
      const deptId = editBtn.getAttribute('data-dept-id');
      const deptName = editBtn.getAttribute('data-dept-name');
      openEditModal(deptId, deptName);
      return;
    }
  });

  // Modal input listeners
  planningHeadcount.addEventListener("input", () => {
    if (!directEntryMode) headcountOrAssignmentChange();
  });

  percentAssigned.addEventListener("input", () => {
    if (Number(percentAssigned.value) > 100) percentAssigned.value = 100;
    if (!directEntryMode) headcountOrAssignmentChange();
  });

  sharingRatio.addEventListener("input", () => {
    if (!directEntryMode) {
      dsrChange();
    }
  });

  percentAssignedOffices.addEventListener("input", () => {
    if (Number(percentAssignedOffices.value) > 100) percentAssignedOffices.value = 100;
    if (!directEntryMode) balanceAssignedCompositionOfficeToWorkstation(percentAssignedOffices.value);
  });

  percentAssignedWorkstations.addEventListener("input", () => {
    if (Number(percentAssignedWorkstations.value) > 100) percentAssignedWorkstations.value = 100;
    if (!directEntryMode) balanceAssignedCompositionWorkstationToOffice(percentAssignedWorkstations.value);
  });

  percentUnassignedOffices.addEventListener("input", () => {
    if (Number(percentUnassignedOffices.value) > 100) percentUnassignedOffices.value = 100;
    if (!directEntryMode) balanceUnassignedCompositionOfficeToWorkstation(percentUnassignedOffices.value);
  });

  percentUnassignedWorkstations.addEventListener("input", () => {
    if (Number(percentUnassignedWorkstations.value) > 100) percentUnassignedWorkstations.value = 100;
    if (!directEntryMode) balanceUnassignedCompositionWorkstationToOffice(percentUnassignedWorkstations.value);
  });

  // Count inputs (direct edit mode)
  [assignedOfficeCount, unassignedOfficeCount, assignedWorkstationCount, unassignedWorkstationCount].forEach(input => {
    if (input) {
      input.addEventListener("input", () => {
        countChange();
      });
    }
  });

  // Headcount +/- buttons
  document.getElementById("hcMinus").addEventListener("click", () => {
    const val = Number(planningHeadcount.value);
    if (val > 0) {
      planningHeadcount.value = val - 1;
      if (!directEntryMode) headcountOrAssignmentChange();
    }
  });

  document.getElementById("hcPlus").addEventListener("click", () => {
    planningHeadcount.value = Number(planningHeadcount.value) + 1;
    if (!directEntryMode) headcountOrAssignmentChange();
  });

  // Mode toggle (By % / Direct Entry)
  document.querySelectorAll('.sbg-mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-mode');
      applyMode(mode);
    });
  });

  // Quick preset buttons
  document.getElementById("presetFullyAssigned").addEventListener("click", () => {
    percentAssigned.value = 100;
    if (!directEntryMode) headcountOrAssignmentChange();
  });

  document.getElementById("presetAllSharing").addEventListener("click", () => {
    percentAssigned.value = 0;
    if (!directEntryMode) headcountOrAssignmentChange();
  });

  // Save button
  saveDepartmentButton.addEventListener("click", saveDepartment);

  // Back to default button
  backToDefaultButton.addEventListener("click", handleBackToDefault);

  // Reset (undo changes) button
  resetDepartmentButton.addEventListener("click", handleReset);

  // Prevent over 100% on percent inputs
  document.querySelectorAll('input[type="number"][max="100"]').forEach(input => {
    input.addEventListener('input', () => {
      if (Number(input.value) > 100) {
        showAlert("Percent inputs can't be over 100%", "warning");
        input.value = 100;
      }
    });
  });
});


// ===== RAPID FILL MODAL =====
const rapidFillModalElement = document.getElementById("rapidFillModal");
const rapidFillModal = new bootstrap.Modal(rapidFillModalElement);
const rapidFillTableBody = document.getElementById("rapidFillTableBody");
const rapidFillButton = document.getElementById("rapidFillButton");
const rapidFillSaveButton = document.getElementById("rapidFillSaveButton");

function populateRapidFillTable() {
  const officeOptionsHtml = document.getElementById("officeOptions").innerHTML;
  const workstationOptionsHtml = document.getElementById("workstationOptions").innerHTML;

  const sorted = [...departments].sort((a, b) => {
    const nameComp = a.name.localeCompare(b.name);
    if (nameComp !== 0) return nameComp;
    return (a.role || '').localeCompare(b.role || '');
  });

  rapidFillTableBody.innerHTML = '';

  for (const dept of sorted) {
    const tr = document.createElement('tr');
    tr.setAttribute('data-department-id', dept._id);

    const officeId = dept.individualWorkSeating.defaultOffice?._id || dept.individualWorkSeating.defaultOffice || '';
    const workstationId = dept.individualWorkSeating.defaultWorkstation?._id || dept.individualWorkSeating.defaultWorkstation || '';

    const asgnOff = dept.seats.offices.assigned || 0;
    const sharedOff = dept.seats.offices.shared || 0;
    const asgnWks = dept.seats.workstations.assigned || 0;
    const sharedWks = dept.seats.workstations.shared || 0;
    const total = asgnOff + sharedOff + asgnWks + sharedWks;

    const rolePart = dept.role ? `<span class="sbg-rapid-dept-role">${escapeHtml(dept.role)}</span>` : '';

    tr.innerHTML = `
      <td><span class="sbg-rapid-dept-name">${escapeHtml(dept.name)}</span>${rolePart}</td>
      <td><input type="number" class="rapid-hc" min="0" step="1" value="${dept.planningHeadcount}"></td>
      <td><select class="rapid-office-type">${officeOptionsHtml}</select></td>
      <td><input type="number" class="rapid-asgn-off" min="0" step="1" value="${asgnOff}"></td>
      <td><input type="number" class="rapid-shared-off" min="0" step="1" value="${sharedOff}"></td>
      <td><select class="rapid-wks-type">${workstationOptionsHtml}</select></td>
      <td><input type="number" class="rapid-asgn-wks" min="0" step="1" value="${asgnWks}"></td>
      <td><input type="number" class="rapid-shared-wks" min="0" step="1" value="${sharedWks}"></td>
      <td><span class="sbg-rapid-total">${total}</span></td>
    `;

    rapidFillTableBody.appendChild(tr);

    // Set selected office
    const officeSelect = tr.querySelector('.rapid-office-type');
    if (officeId) {
      for (const opt of officeSelect.options) {
        opt.selected = (opt.value === officeId);
      }
    }

    // Set selected workstation
    const wksSelect = tr.querySelector('.rapid-wks-type');
    if (workstationId) {
      for (const opt of wksSelect.options) {
        opt.selected = (opt.value === workstationId);
      }
    }
  }
}

function recalcRapidRowTotal(tr) {
  const asgnOff = Number(tr.querySelector('.rapid-asgn-off').value) || 0;
  const sharedOff = Number(tr.querySelector('.rapid-shared-off').value) || 0;
  const asgnWks = Number(tr.querySelector('.rapid-asgn-wks').value) || 0;
  const sharedWks = Number(tr.querySelector('.rapid-shared-wks').value) || 0;
  tr.querySelector('.sbg-rapid-total').textContent = asgnOff + sharedOff + asgnWks + sharedWks;
}

// Event delegation for live total updates
if (rapidFillTableBody) {
  rapidFillTableBody.addEventListener('input', (e) => {
    if (e.target.matches('input[type="number"]')) {
      const tr = e.target.closest('tr');
      if (tr) recalcRapidRowTotal(tr);
    }
  });
}

async function saveRapidFill() {
  const rows = rapidFillTableBody.querySelectorAll('tr[data-department-id]');
  const deptUpdates = [];

  for (const row of rows) {
    const id = row.getAttribute('data-department-id');
    const planningHeadcountVal = Number(row.querySelector('.rapid-hc').value) || 0;
    const defaultOfficeVal = row.querySelector('.rapid-office-type').value;
    const defaultWorkstationVal = row.querySelector('.rapid-wks-type').value;
    const asgnOff = Number(row.querySelector('.rapid-asgn-off').value) || 0;
    const sharedOff = Number(row.querySelector('.rapid-shared-off').value) || 0;
    const asgnWks = Number(row.querySelector('.rapid-asgn-wks').value) || 0;
    const sharedWks = Number(row.querySelector('.rapid-shared-wks').value) || 0;

    deptUpdates.push({
      _id: id,
      planningHeadcount: planningHeadcountVal,
      defaultOffice: defaultOfficeVal,
      defaultWorkstation: defaultWorkstationVal,
      seats: {
        offices: { assigned: asgnOff, shared: sharedOff },
        workstations: { assigned: asgnWks, shared: sharedWks }
      }
    });
  }

  rapidFillModal.hide();
  showAlert('Saving all departments...', 'primary', true);

  try {
    const url = `/user/projects/${projectId}/scenarios/${scenarioId}/bulkCustomizeDepartments`;
    const response = await fetch(url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: JSON.stringify({ departments: deptUpdates })
    });

    if (!response.ok) throw new Error('Failed to bulk update departments');

    // Refresh each department's local data
    for (const dept of deptUpdates) {
      const updated = await refreshDepartmentData(dept._id);
      updateLocalDepartment(dept._id, updated);
    }

    await updateSeatTotals();
    renderGrid();
    showAlert('All departments updated', 'success');
  } catch (e) {
    showAlert('Error saving departments', 'danger');
  }
}

if (rapidFillButton) {
  rapidFillButton.addEventListener('click', () => {
    populateRapidFillTable();
    rapidFillModal.show();
  });
}

if (rapidFillSaveButton) {
  rapidFillSaveButton.addEventListener('click', saveRapidFill);
}


// ===== VIDEO HELP =====
const helpButton = document.getElementById('helpButton');
if (helpButton) {
  helpButton.addEventListener('click', function() {
    let videoContainer = document.getElementById('videoContainer');
    if (videoContainer.style.display === 'none' || videoContainer.style.display === '') {
      const videoHTML = '<iframe width="100%" height="100%" src="https://www.youtube.com/embed/_0ecBuP9-oY?si=TiUFgoJHnxoaMgVu" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>';
      videoContainer.style.display = 'block';
      videoContainer.innerHTML = videoHTML + videoContainer.innerHTML;
    } else {
      videoContainer.style.display = 'none';
      videoContainer.innerHTML = '';
    }
  });
}

const videoContainer = document.getElementById('videoContainer');
if (videoContainer) {
  videoContainer.addEventListener('click', function(e) {
    if (e.target && e.target.id === 'closeButton') {
      videoContainer.style.display = 'none';
      videoContainer.innerHTML = '';
    }
  });
}


// ===== AI ASSISTANT (PRESERVED) =====
const pokyAssistantModal = new bootstrap.Modal(document.getElementById('pokyAssistantModal'));

const pokyButton = document.getElementById("pokyButton");
if (pokyButton) {
  pokyButton.addEventListener("click", () => {
    pokyAssistantModal.show();
  });
}

const sendButton = document.getElementById("sendButton");
const messageInput = document.getElementById("messageInput");
const chatMessagesContainer = document.getElementById("chatMessagesContainer");
let chatHistory = [];

function addMessage(content, sender, isHTML = false) {
  const message = document.createElement("div");
  message.classList.add("message", sender === "user" ? "user-message" : "ai-message");
  if (isHTML) {
    message.innerHTML = content;
  } else {
    message.textContent = content;
  }
  chatMessagesContainer.appendChild(message);
  chatMessagesContainer.scrollTop = chatMessagesContainer.scrollHeight;
}

const fetchData = async (url, method = "GET", body = null) => {
  const options = { method, headers: { "Content-Type": "application/json" } };
  if (body) options.body = JSON.stringify(body);
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Something went wrong.");
  return data;
};

const toggleSpinner = (show) => {
  const aiSpinner = document.getElementById("aiSpinner");
  aiSpinner.classList.toggle("d-none", !show);
  sendButton.classList.toggle("d-none", show);
};

const processUserMessage = () => {
  const message = messageInput.value.trim();
  if (!message) return;
  messageInput.value = "";
  toggleSpinner(true);
  addMessage(message, "user");
  chatHistory.push({ role: "user", content: message });
}

const sortingHat = async () => {
  try {
    const data = await fetchData("/poky/sortingHat", "POST", { chatHistory, pageSpecificPrompt: 'headcountSeatsByGroup' });
    const validTypes = ["action", "question", "misc"];
    if (!data.type || !validTypes.includes(data.type)) {
      addMessage(data.message || "Invalid input. Please try again.", "ai");
      chatHistory.push({ role: "assistant", content: data.message });
      return;
    }
    return { userPromptType: data.type };
  } catch (error) {
    addMessage("Something went wrong. Please try again.", "ai");
  }
};

const questionIntent = async () => {
  try {
    const data = await fetchData("/poky/question/intent", "POST", { chatHistory, page: "headcountSeatsByGroup" });
    const validIntents = ["definition/validation", "philosophy", "process/diagnostic"];
    const validContexts = ["page-specific", "general"];
    if (!data.intent || !validIntents.includes(data.intent)) {
      addMessage(data.message || "Invalid input. Please try again.", "ai");
      chatHistory.push({ role: "assistant", content: data.message });
      return;
    }
    if (!data.context || !validContexts.includes(data.context)) {
      addMessage(data.message || "Invalid input. Please try again.", "ai");
      chatHistory.push({ role: "assistant", content: data.message });
      return;
    }
    return { intent: data.intent, context: data.context };
  } catch (error) {
    addMessage("Something went wrong. Please try again.", "ai");
  }
}

const questionAnswer = async (intent, context = 'general') => {
  try {
    const data = await fetchData("/poky/question/answer", "POST", { chatHistory, intent, context, page: "headcountSeatsByGroup" });
    addMessage(data, "ai", true);
  } catch (error) {
    addMessage("Something went wrong. Please try again.", "ai");
  }
}

const actions = async () => {
  try {
    const data = await fetchData(`/user/projects/${projectId}/scenarios/${scenarioId}/headcount/seatsByGroup/ai-helper`, "POST", { chatHistory });

    if (!data.valid) {
      addMessage(data.message || "Invalid request. Please check your input.", "ai");
      chatHistory.push({ role: "assistant", content: data.message });
      return;
    }

    if (data.departments) {
      for (const department of data.departments) {
        await updateSeatTotals();
        // Refresh this department's data and update local state
        const updated = await refreshDepartmentData(department._id);
        updateLocalDepartment(department._id, updated);
      }
      renderGrid();
    }

    const actionMessage = `${data.message} <i class="bi bi-check-circle-fill checkmark-animate"></i>`;
    addMessage(actionMessage, "ai", true);
  } catch (error) {
    addMessage("Something went wrong. Please try again.", "ai");
  }
}

const chitChat = async () => {
  try {
    const data = await fetchData(`/poky/chitChat`, "POST", { chatHistory });
    addMessage(data || "Hi I'm here to help make your life a bit easier. How can I help?", "ai");
  } catch (error) {
    addMessage("Something went wrong. Please try again.", "ai");
  }
}

let followUp = false;

sendButton.addEventListener("click", async () => {
  try {
    processUserMessage();
    const sortingHatResponse = await sortingHat(chatHistory);
    if (!sortingHatResponse || !sortingHatResponse.userPromptType) {
      addMessage("Something went wrong.", "ai");
      return;
    }
    const { userPromptType } = sortingHatResponse;
    if (userPromptType === "action") {
      await actions();
    } else if (userPromptType === "question") {
      const result = await questionIntent();
      if (result) {
        await questionAnswer(result.intent, result.context);
      }
    } else {
      if (followUp) {
        await actions();
      } else {
        await chitChat();
      }
    }
  } catch (error) {
    addMessage("Something went wrong. Please try again.", "ai");
  } finally {
    toggleSpinner(false);
  }
});

messageInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    sendButton.click();
  }
});

const createPutObjectsFromDepartment = (department) => {
  return {
    planningHeadcount: department.planningHeadcount,
    defaultWorkstation: department.individualWorkSeating.defaultWorkstation._id,
    defaultOffice: department.individualWorkSeating.defaultOffice._id,
    individualWorkSeating: {
      useDefault: department.individualWorkSeating.useDefault,
      dsr: Number(department.individualWorkSeating.dsr),
      percentAssigned: Number(department.individualWorkSeating.percentAssigned),
      assignedPercentEnclosed: Number(department.individualWorkSeating.assignedPercentEnclosed),
      sharedPercentEnclosed: Number(department.individualWorkSeating.sharedPercentEnclosed),
      defaultWorkstation: department.individualWorkSeating.defaultWorkstation._id,
      defaultOffice: department.individualWorkSeating.defaultOffice._id
    },
    seats: {
      workstations: {
        assigned: Number(department.seats.workstations.assigned),
        shared: Number(department.seats.workstations.shared),
        total: Number(department.seats.workstations.assigned) + Number(department.seats.workstations.shared)
      },
      offices: {
        assigned: Number(department.seats.offices.assigned),
        shared: Number(department.seats.offices.shared),
        total: Number(department.seats.offices.assigned) + Number(department.seats.offices.shared)
      }
    }
  };
};
