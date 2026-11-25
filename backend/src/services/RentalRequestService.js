const rentalRequestRepository = require('../repositories/RentalRequestRepository');
const AppError = require('../utils/AppError');
const { parseId, assertFound, assertOwner } = require('../utils/ownership');
const { parseText, parseInteger, parseDateOnly, collect } = require('../utils/validators');
const { ageFrom } = require('../utils/dates');

const REQUEST_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'];
// Lời nhắn, lời phản hồi lưu ở cột VARCHAR(191)
const NOTE_MAX_LENGTH = 191;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;
const ROOM_NOT_FOUND = 'Không tìm thấy phòng';
const NOT_FOUND = 'Không tìm thấy yêu cầu thuê';
const FORBIDDEN = 'Bạn không có quyền với yêu cầu thuê này';
const ALREADY_PROCESSED = 'Yêu cầu đã được xử lý trước đó';
const ROOM_TAKEN = 'Phòng đã có người thuê, không thể duyệt yêu cầu này';
// Lời phản hồi khi tự từ chối các yêu cầu khác của phòng vừa có người thuê (UC-04, phương án A)
const ROOM_TAKEN_REPLY = 'Phòng đã có người thuê';
// Trùng mã hợp đồng (hai phòng duyệt cùng lúc) thì thử lại cả transaction tối đa 3 lần
const CONTRACT_CODE_ATTEMPTS = 3;
// Thời hạn hợp đồng tối đa (năm)
const CONTRACT_MAX_YEARS = 5;
// Việt Nam UTC+7: "hôm nay" tính theo giờ Việt Nam
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

// "YYYY-MM-DD" của hôm nay theo giờ Việt Nam
function todayInVietnam(now = new Date()) {
  return new Date(now.getTime() + VIETNAM_OFFSET_MS).toISOString().slice(0, 10);
}

// "YYYY-MM-DD" cộng thêm số năm (29/02 + 1 năm -> 01/03)
function addYears(day, years) {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(Date.UTC(year + years, month - 1, date)).toISOString().slice(0, 10);
}

// Ngày (cột DATE) <-> "YYYY-MM-DD"
const toDay = (value) => (value ? value.toISOString().slice(0, 10) : null);
const fromDay = (day) => new Date(`${day}T00:00:00.000Z`);

// Tiền tố mã hợp đồng theo tháng (giờ Việt Nam), vd "HD-202611-"
function contractCodePrefix(now = new Date()) {
  const [year, month] = todayInVietnam(now).split('-');
  return `HD-${year}${month}-`;
}

// Lỗi trùng khóa unique ở cột mã hợp đồng
function isDuplicateContractCode(err) {
  return err?.code === 'P2002' && String(err.meta?.target ?? '').includes('code');
}

// Phòng rút gọn trong danh sách yêu cầu: ảnh bìa và nhà trọ (không lộ id chủ trọ)
function toRoomSummary(room) {
  const { property } = room;
  return {
    id: room.id,
    code: room.code,
    price: room.price,
    deposit: room.deposit,
    area: room.area,
    status: room.status,
    coverImage: room.images[0]?.url ?? null,
    property: {
      id: property.id,
      name: property.name,
      address: property.address,
      ward: property.ward,
      district: property.district,
      province: property.province,
    },
  };
}

// Người thuê trong yêu cầu chủ trọ nhận được: liên hệ và hồ sơ, hiện tuổi thay cho ngày sinh
function toTenantView(tenant) {
  return {
    id: tenant.id,
    fullName: tenant.fullName,
    phone: tenant.phone,
    email: tenant.email,
    gender: tenant.gender ?? null,
    age: ageFrom(tenant.birthDate ?? null),
    bio: tenant.bio ?? null,
    occupation: tenant.occupation ?? null,
    habits: (tenant.habits ?? []).map((item) => item.habit),
  };
}

// contract: { id, code } của hợp đồng tạo từ yêu cầu (chỉ khi đã duyệt), hoặc null
function toRequestView(request, contract = null) {
  return {
    id: request.id,
    roomId: request.roomId,
    status: request.status,
    expectedMoveIn: toDay(request.expectedMoveIn),
    note: request.note,
    ownerReply: request.ownerReply,
    respondedAt: request.respondedAt,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
    room: toRoomSummary(request.room),
    contractId: contract?.id ?? null,
    contractCode: contract?.code ?? null,
  };
}

function toContractView(contract) {
  return {
    id: contract.id,
    code: contract.code,
    roomId: contract.roomId,
    tenantId: contract.tenantId,
    ownerId: contract.ownerId,
    startDate: toDay(contract.startDate),
    endDate: toDay(contract.endDate),
    price: contract.price,
    deposit: contract.deposit,
    status: contract.status,
    createdAt: contract.createdAt,
  };
}

// Nghiệp vụ yêu cầu thuê (sơ đồ lớp UC-03 Gửi yêu cầu thuê, UC-04 Duyệt yêu cầu, UC-13 Theo dõi yêu cầu)
class RentalRequestService {
  constructor(rentalRequestRepo) {
    this.rentalRequestRepository = rentalRequestRepo;
  }

  // Trả về dữ liệu đã chuẩn hóa; sai thì ném AppError 400 kèm lỗi theo từng trường.
  // Ngày dự kiến vào ở: từ hôm nay (giờ Việt Nam) đến tối đa 1 năm sau.
  validateRequest(data, today = todayInVietnam()) {
    const { values, errors } = collect({
      roomId: parseInteger(data.roomId, 'Phòng', 1),
      expectedMoveIn: parseDateOnly(data.expectedMoveIn, 'Ngày dự kiến vào ở'),
      note: parseText(data.note, 'Lời nhắn', { required: false, max: NOTE_MAX_LENGTH }),
    });
    if (!errors.expectedMoveIn) {
      if (values.expectedMoveIn < today) {
        errors.expectedMoveIn = 'Ngày dự kiến vào ở không được ở trong quá khứ';
      } else if (values.expectedMoveIn > addYears(today, 1)) {
        errors.expectedMoveIn = 'Ngày dự kiến vào ở tối đa 1 năm kể từ hôm nay';
      }
    }
    if (Object.keys(errors).length > 0) throw new AppError(400, 'Dữ liệu không hợp lệ', errors);
    return values;
  }

  // UC-03: kiểm tra phòng còn trống và có tin đã duyệt, người thuê chưa có yêu cầu đang chờ cho phòng này,
  // rồi lưu yêu cầu ở trạng thái chờ. Mọi kiểm tra chạy trong khóa dòng phòng để không lưu trùng khi gửi cùng lúc.
  async createRequest(tenantId, data) {
    const { roomId, expectedMoveIn, note } = this.validateRequest(data || {});
    const request = await this.rentalRequestRepository.withRoomLock(roomId, async (repo) => {
      const room = await repo.findRoomById(roomId);
      // Giống trang chi tiết (UC-12): chưa có tin đã duyệt hoặc chủ trọ bị khóa thì coi như không có phòng
      if (!room || room.posts.length === 0 || room.property.owner.status !== 'ACTIVE') {
        throw new AppError(404, ROOM_NOT_FOUND);
      }
      // Route chỉ cho TENANT nên không xảy ra; vẫn chặn để nghiệp vụ không phụ thuộc vào route
      if (room.property.ownerId === tenantId) throw new AppError(403, 'Bạn không thể thuê phòng của chính mình');
      if (room.status !== 'AVAILABLE') throw new AppError(409, 'Phòng đã cho thuê, không thể gửi yêu cầu');
      if (await repo.findPending(roomId, tenantId)) {
        throw new AppError(409, 'Bạn đã gửi yêu cầu thuê phòng này, đang chờ chủ trọ phản hồi');
      }
      return repo.create({ roomId, tenantId, note, expectedMoveIn: fromDay(expectedMoveIn) });
    });
    return toRequestView(request);
  }

  // Đọc ?status=&page=&limit= (và &roomId= nếu withRoomId); sai thì 400, limit lớn hơn 50 thì hạ về 50
  parseListQuery(query, { withRoomId = false } = {}) {
    const errors = {};
    let status;
    if (query.status !== undefined && query.status !== '') {
      if (REQUEST_STATUSES.includes(query.status)) status = query.status;
      else errors.status = 'Trạng thái chỉ được là PENDING, APPROVED hoặc REJECTED';
    }
    const page = query.page === undefined ? { value: 1 } : parseInteger(query.page, 'Trang', 1);
    const limit = query.limit === undefined ? { value: DEFAULT_LIMIT } : parseInteger(query.limit, 'Số dòng mỗi trang', 1);
    const roomId =
      withRoomId && query.roomId !== undefined && query.roomId !== '' ? parseInteger(query.roomId, 'Phòng', 1) : { value: undefined };
    if (page.error) errors.page = page.error;
    if (limit.error) errors.limit = limit.error;
    if (roomId.error) errors.roomId = roomId.error;
    if (Object.keys(errors).length > 0) throw new AppError(400, 'Tham số không hợp lệ', errors);
    return { status, roomId: roomId.value, page: page.value, limit: Math.min(limit.value, MAX_LIMIT) };
  }

  // Gắn hợp đồng (id, mã) cho các yêu cầu đã duyệt: hợp đồng mới nhất cùng phòng, cùng người thuê
  async withContracts(requests) {
    const approved = requests.filter((r) => r.status === 'APPROVED');
    const contracts = await this.rentalRequestRepository.findContracts(
      approved.map((r) => ({ roomId: r.roomId, tenantId: r.tenantId })),
    );
    return requests.map((request) => ({
      ...toRequestView(request, request.status === 'APPROVED' ? contracts.get(`${request.roomId}|${request.tenantId}`) : null),
      ...(request.tenant && { tenant: toTenantView(request.tenant) }),
    }));
  }

  // UC-13: yêu cầu của người thuê; yêu cầu đã duyệt kèm hợp đồng (nếu đã có) để mở hợp đồng
  async listByTenant(tenantId, query = {}) {
    const { status, roomId, page, limit } = this.parseListQuery(query, { withRoomId: true });
    const [requests, total] = await Promise.all([
      this.rentalRequestRepository.findByTenant(tenantId, { status, roomId, skip: (page - 1) * limit, take: limit }),
      this.rentalRequestRepository.countByTenant(tenantId, { status, roomId }),
    ]);
    return {
      items: await this.withContracts(requests),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // Chủ trọ xem yêu cầu gửi đến các phòng của mình (kèm liên hệ người thuê)
  async listByOwner(ownerId, query = {}) {
    const { status, page, limit } = this.parseListQuery(query);
    const [requests, total] = await Promise.all([
      this.rentalRequestRepository.findByOwner(ownerId, { status, skip: (page - 1) * limit, take: limit }),
      this.rentalRequestRepository.countByOwner(ownerId, { status }),
    ]);
    return {
      items: await this.withContracts(requests),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // Người thuê hủy (xóa) yêu cầu đang chờ của mình. Đã được chủ trọ xử lý (kể cả vừa xong) -> 409
  async cancel(rawId, tenantId) {
    const request = assertFound(await this.rentalRequestRepository.findById(parseId(rawId, NOT_FOUND)), NOT_FOUND);
    assertOwner(request.tenantId, tenantId, FORBIDDEN);
    if (request.status !== 'PENDING' || (await this.rentalRequestRepository.deletePending(request.id)) === 0) {
      throw new AppError(409, 'Chỉ hủy được yêu cầu đang chờ chủ trọ phản hồi');
    }
  }

  // Yêu cầu theo id trên URL thuộc phòng của chủ trọ này: không có -> 404, phòng của người khác -> 403
  async getOwnedRequest(rawId, ownerId) {
    const request = assertFound(await this.rentalRequestRepository.findById(parseId(rawId, NOT_FOUND)), NOT_FOUND);
    assertOwner(request.room.property.ownerId, ownerId, FORBIDDEN);
    return request;
  }

  // Dữ liệu duyệt: ngày bắt đầu từ hôm nay đến tối đa 1 năm; ngày kết thúc sau ngày bắt đầu, tối đa 5 năm;
  // tiền cọc là số nguyên không âm; lời nhắn cho người thuê tùy chọn
  validateApproval(data, today = todayInVietnam()) {
    const { values, errors } = collect({
      startDate: parseDateOnly(data.startDate, 'Ngày bắt đầu'),
      endDate: parseDateOnly(data.endDate, 'Ngày kết thúc'),
      deposit: parseInteger(data.deposit, 'Tiền cọc', 0),
      ownerReply: parseText(data.ownerReply, 'Lời nhắn', { required: false, max: NOTE_MAX_LENGTH }),
    });
    if (!errors.startDate) {
      if (values.startDate < today) errors.startDate = 'Ngày bắt đầu không được ở trong quá khứ';
      else if (values.startDate > addYears(today, 1)) errors.startDate = 'Ngày bắt đầu tối đa 1 năm kể từ hôm nay';
    }
    if (!errors.startDate && !errors.endDate) {
      if (values.endDate <= values.startDate) errors.endDate = 'Ngày kết thúc phải sau ngày bắt đầu';
      else if (values.endDate > addYears(values.startDate, CONTRACT_MAX_YEARS)) {
        errors.endDate = `Thời hạn hợp đồng tối đa ${CONTRACT_MAX_YEARS} năm`;
      }
    }
    if (Object.keys(errors).length > 0) throw new AppError(400, 'Dữ liệu không hợp lệ', errors);
    return values;
  }

  // Mã kế tiếp sau lastCode cùng tiền tố: HD-202611-0001, 0002, ... (từ 10000 trở đi tự dài thêm)
  nextContractCode(prefix, lastCode) {
    const last = lastCode ? Number(lastCode.slice(prefix.length)) : 0;
    const next = Number.isSafeInteger(last) ? last + 1 : 1;
    return prefix + String(next).padStart(4, '0');
  }

  // UC-04: duyệt yêu cầu. Trong MỘT transaction có khóa dòng phòng:
  // yêu cầu PENDING -> APPROVED, tạo hợp đồng (giá lấy từ phòng), phòng -> RENTED,
  // các yêu cầu đang chờ khác của phòng -> REJECTED "Phòng đã có người thuê".
  // Lỗi ở bất kỳ bước nào thì không thay đổi gì (rollback).
  async approve(rawId, ownerId, data) {
    const request = await this.getOwnedRequest(rawId, ownerId);
    const { startDate, endDate, deposit, ownerReply } = this.validateApproval(data || {});
    if (request.status !== 'PENDING') throw new AppError(409, ALREADY_PROCESSED);
    if (request.tenant.status === 'LOCKED') throw new AppError(409, 'Tài khoản người thuê đang bị khóa, không thể duyệt');

    for (let attempt = 1; ; attempt += 1) {
      try {
        return await this.rentalRequestRepository.withRoomLock(request.roomId, async (repo) => {
          const now = new Date();
          if ((await repo.updateStatus(request.id, { status: 'APPROVED', ownerReply, respondedAt: now })) === 0) {
            throw new AppError(409, ALREADY_PROCESSED);
          }
          const room = await repo.findRoomById(request.roomId);
          if (room.status !== 'AVAILABLE' || (await repo.countActiveContracts(room.id)) > 0) {
            throw new AppError(409, ROOM_TAKEN);
          }
          const prefix = contractCodePrefix(now);
          const contract = await repo.createContract({
            code: this.nextContractCode(prefix, await repo.findLastContractCode(prefix)),
            roomId: room.id,
            tenantId: request.tenantId,
            ownerId,
            startDate: fromDay(startDate),
            endDate: fromDay(endDate),
            price: room.price,
            deposit,
          });
          await repo.markRoomRented(room.id);
          await repo.rejectOtherPending(room.id, request.id, { ownerReply: ROOM_TAKEN_REPLY, respondedAt: now });
          const approved = await repo.findById(request.id);
          return { request: toRequestView(approved, contract), contract: toContractView(contract) };
        });
      } catch (err) {
        if (!isDuplicateContractCode(err)) throw err;
        if (attempt >= CONTRACT_CODE_ATTEMPTS) throw new AppError(409, 'Không tạo được mã hợp đồng, vui lòng thử lại');
      }
    }
  }

  // UC-04: từ chối yêu cầu, bắt buộc có lời phản hồi cho người thuê
  async reject(rawId, ownerId, reason) {
    const request = await this.getOwnedRequest(rawId, ownerId);
    const parsed = parseText(reason, 'Lời phản hồi', { max: NOTE_MAX_LENGTH });
    if (parsed.error) throw new AppError(400, parsed.error, { ownerReply: parsed.error });
    const updated = await this.rentalRequestRepository.updateStatus(request.id, {
      status: 'REJECTED',
      ownerReply: parsed.value,
      respondedAt: new Date(),
    });
    if (updated === 0) throw new AppError(409, ALREADY_PROCESSED);
    return toRequestView(await this.rentalRequestRepository.findById(request.id));
  }
}

module.exports = new RentalRequestService(rentalRequestRepository);
module.exports.todayInVietnam = todayInVietnam;
module.exports.contractCodePrefix = contractCodePrefix;
