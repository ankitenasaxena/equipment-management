const endpoints = [
  {
    method: 'GET', path: '/api/equipment', label: 'List equipment',
    description: 'Returns Army, Navy and Air Force equipment, newest additions first.',
  },
  {
    method: 'GET', path: '/api/equipment/:id', label: 'Get details',
    description: 'Find one item by its numeric ID, including its last and next service dates.',
  },
  {
    method: 'POST', path: '/api/equipment', label: 'Add equipment',
    description: 'Use a unique asset tag and choose Army, Navy or Air Force for the branch.',
    body: {
      name: 'Comet Utility Vehicle', assetTag: 'EQ-2001', branch: 'Army', category: 'Vehicles',
      status: 'Available', location: 'Depot Beta', nextServiceDate: null,
    },
  },
  {
    method: 'PATCH', path: '/api/equipment/:id', label: 'Update equipment',
    description: 'Send only the fields you want to change. Use Available, In maintenance or Out of service for status.',
    body: { status: 'In maintenance' },
  },
  {
    method: 'DELETE', path: '/api/equipment/:id', label: 'Delete equipment',
    description: 'Permanently removes the item and all of its maintenance records.',
    confirm: id => `Delete equipment #${id} and all its maintenance records?`,
    result: 'Equipment and related maintenance records deleted.',
  },
  {
    method: 'GET', path: '/api/maintenance', label: 'List records',
    description: 'Returns the latest service records first. Leave the ID blank to see all equipment.',
    filter: true,
  },
  {
    method: 'POST', path: '/api/maintenance', label: 'Add record',
    description: 'Log completed work. Choose Inspection, Preventive or Repair for the service type.',
    body: {
      equipmentId: 24, serviceDate: new Date().toLocaleDateString('sv-SE'),
      type: 'Inspection', notes: 'Checked the equipment and updated its inventory label.',
    },
  },
  {
    method: 'PATCH', path: '/api/maintenance/:id', label: 'Update record',
    description: 'Update the service date, type or notes. The equipment ID stays the same.',
    body: { notes: 'Inspection complete. Replaced the worn label.' },
  },
  {
    method: 'DELETE', path: '/api/maintenance/:id', label: 'Delete record',
    description: 'Permanently removes one maintenance record. The equipment stays in the inventory.',
    confirm: id => `Delete maintenance record #${id}?`,
    result: 'Maintenance record deleted.',
  },
];

const get = id => document.getElementById(id);
const form = document.querySelector('form');
const picker = get('picker');
const id = get('id');
const body = get('body');
let selected;
let equipmentId = 24;
let maintenanceId = 46;

const buttons = endpoints.map((endpoint, index) => {
  const { method, path, label } = endpoint;
  const button = document.createElement('button');
  const badge = document.createElement('span');
  badge.className = 'badge ' + method;
  badge.textContent = method;
  button.append(badge, label);
  button.addEventListener('click', () => select(index));
  get(path.split('/')[2]).append(button);
  picker.add(new Option(`${method} · ${label}`, index));
  return button;
});

function show(status, message, color = '') {
  get('status').className = 'badge ' + color;
  get('status').textContent = status;
  get('response').textContent = message;
  get('response').scrollTop = 0;
}

function updatePath() {
  const path = selected.path.replace(':id', id.value || ':id');
  get('path').textContent = selected.filter && id.value ? `${path}?equipmentId=${id.value}` : path;
  show('', 'Run the request to see the response.');
}

function select(index) {
  selected = endpoints[index];
  buttons.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
  picker.selectedIndex = index;
  get('method').className = 'badge ' + selected.method;
  get('method').textContent = selected.method;
  get('description').textContent = selected.description;
  get('run').classList.toggle('danger', selected.method === 'DELETE');
  id.required = selected.path.includes(':id');
  const record = selected.path === '/api/maintenance/:id';
  get('id-name').textContent = record ? 'Maintenance record ID' : 'Equipment ID';
  get('id-field').hidden = !id.required && !selected.filter;
  get('optional').hidden = !selected.filter;
  id.value = record ? maintenanceId : id.required ? equipmentId : '';
  get('json-field').hidden = !selected.body;
  if (selected.body) {
    const sample = { ...selected.body };
    if ('equipmentId' in sample) sample.equipmentId = equipmentId;
    body.value = JSON.stringify(sample, null, 2);
    body.rows = body.value.split('\n').length;
  }
  updatePath();
}

async function run(event) {
  event.preventDefault();
  const { method } = selected;
  if (method === 'DELETE' && !confirm(selected.confirm(id.value))) return;

  const options = { method, signal: AbortSignal.timeout(10000) };
  if (selected.body) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = body.value;
  }
  const controls = [...buttons, picker, ...form.elements];
  controls.forEach(control => control.disabled = true);
  show('Sending…', 'Waiting for the management API…');
  try {
    const response = await fetch(get('path').textContent, options);
    const data = response.status === 204 ? null : await response.json();
    const output = data ? JSON.stringify(data, null, 2) : selected.result;
    show(`${response.status} ${response.statusText}`, output, response.ok ? 'success' : 'error');
    if (response.ok && data?.assetTag) equipmentId = data.equipmentId ?? data.id;
    if (response.ok && data?.equipmentId) maintenanceId = data.id;
  } catch {
    show('Request failed', 'Could not read the response. Check that the management API is running.', 'error');
  } finally {
    controls.forEach(control => control.disabled = false);
  }
}

picker.addEventListener('change', () => select(picker.selectedIndex));
form.addEventListener('input', updatePath);
form.addEventListener('submit', run);
select(0);
form.requestSubmit();
