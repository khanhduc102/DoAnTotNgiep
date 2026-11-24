import { ArrowRight, MapPin, Phone, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import PageState from "../../components/common/PageState";
import CtaButton from "../../components/ui/CtaButton";
import Icon from "../../components/ui/Icon";
import MoneyText from "../../components/ui/MoneyText";
import PageHeader from "../../components/ui/PageHeader";
import { ListSkeleton } from "../../components/ui/Skeletons";
import { useAuth } from "../../context/AuthContext";
import RoomImagePlaceholder from "../../components/rooms/RoomImagePlaceholder";
import { listMyContracts } from "../../services/contractService";
import { fileUrl } from "../../services/httpClient";
import { listMyInvoices } from "../../services/invoiceService";
import { listMyRequests } from "../../services/rentalRequestService";
import { formatAddress } from "../../utils/address";
import {
  formatDate,
  formatDay,
  formatMoney,
  formatNumber,
} from "../../utils/format";
import "../../components/ui/list.css";
import "./tenant.css";

// Số mục mỗi danh sách trong khối "Cần làm"
const PEEK = 3;

// Một phòng đang thuê: ảnh bìa phòng, tên phòng, địa chỉ, ba con số chính (giá thuê, hợp đồng đến ngày, còn nợ), liên hệ chủ nhà
function RentedRoom({ contract }) {
  const { property, owner } = contract;
  return (
    <article className="dh-rented" data-contract-id={contract.id}>
      <Link
        to={`/rooms/${contract.room.id}`}
        className="dh-rented__photo"
        tabIndex={-1}
        aria-hidden="true"
      >
        {contract.room.coverImage ? (
          <img
            src={fileUrl(contract.room.coverImage)}
            alt=""
            width="800"
            height="600"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <RoomImagePlaceholder />
        )}
      </Link>
      <div className="dh-rented__body">
        <div className="dh-rented__head">
          <h3 className="dh-rented__title">
            <Link to={`/rooms/${contract.room.id}`}>
              Phòng {contract.room.code} — {property.name}
            </Link>
          </h3>
          <p className="dh-rented__address">
            <Icon as={MapPin} size={16} />
            <span>{formatAddress(property)}</span>
          </p>
        </div>
        <dl className="dh-figures">
          <div>
            <dt>Giá thuê</dt>
            <dd>
              <MoneyText value={contract.price} variant="strong" />
              <span className="dh-figures__unit">/tháng</span>
            </dd>
          </div>
          <div>
            <dt>Hợp đồng đến</dt>
            <dd>{formatDay(contract.endDate)}</dd>
          </div>
          <div>
            <dt>Còn nợ</dt>
            <dd
              className={
                contract.unpaidAmount > 0 ? "dh-figures__debt" : undefined
              }
            >
              {contract.unpaidAmount > 0
                ? formatMoney(contract.unpaidAmount)
                : "Không"}
            </dd>
          </div>
        </dl>
        <div className="dh-rented__foot">
          <p className="dh-rented__owner">
            Chủ nhà <strong>{owner.fullName}</strong>
            <a href={`tel:${owner.phone}`} className="dh-rented__phone">
              <Icon as={Phone} size={16} />
              {owner.phone}
            </a>
          </p>
          <div className="dh-rented__links">
            <Link
              to={`/tenant/contracts?contractId=${contract.id}`}
              className="dh-arrow-link"
            >
              Xem hợp đồng
            </Link>
            <Link
              to={`/tenant/contracts?tab=invoices&contractId=${contract.id}`}
              className="dh-arrow-link"
            >
              Xem hóa đơn
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}

// Trang tổng quan của người thuê (dùng các API UC-13, UC-14 sẵn có): phòng đang thuê, rồi những việc cần làm
// (hóa đơn chưa trả, yêu cầu đang chờ chủ trọ trả lời).
export default function TenantDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      listMyRequests(
        new URLSearchParams({ status: "PENDING", limit: String(PEEK) }),
      ),
      listMyContracts(),
      listMyInvoices(
        new URLSearchParams({ status: "UNPAID", limit: String(PEEK) }),
      ),
    ])
      .then(([requests, contracts, invoices]) => {
        if (!active) return;
        setResult({
          key: reloadKey,
          pendingRequests: requests.pagination.total,
          requestItems: requests.items,
          activeContracts: contracts.filter(
            (contract) => contract.status === "ACTIVE",
          ),
          unpaidAmount: invoices.summary.unpaidAmount,
          unpaidCount: invoices.summary.unpaidCount,
          invoiceItems: invoices.items,
        });
      })
      .catch((error) => active && setResult({ key: reloadKey, error }));
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const renderBody = () => {
    if (!result || result.key !== reloadKey) return <ListSkeleton rows={2} />;
    if (result.error)
      return (
        <PageState
          status="error"
          message={result.error.message}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      );
    const {
      activeContracts,
      unpaidAmount,
      unpaidCount,
      invoiceItems,
      pendingRequests,
      requestItems,
    } = result;

    return (
      <div className="dh-tenant-home">
        <section
          className="dh-tenant-home__rooms"
          aria-labelledby="rented-title"
        >
          <h2 id="rented-title" className="dh-block-title">
            Phòng đang thuê
            {activeContracts.length > 1 && (
              <span className="dh-block-title__count">
                {activeContracts.length}
              </span>
            )}
          </h2>
          {activeContracts.length === 0 ? (
            <div className="dh-blank">
              <p>
                Bạn chưa thuê phòng nào. Khi chủ trọ duyệt yêu cầu thuê, phòng
                sẽ hiện ở đây.
              </p>
              <Link to="/rooms" className="dh-arrow-link">
                Tìm phòng
                <Icon as={ArrowRight} size={16} />
              </Link>
            </div>
          ) : (
            <div className="dh-tenant-home__list">
              {activeContracts.map((contract) => (
                <RentedRoom key={contract.id} contract={contract} />
              ))}
            </div>
          )}
        </section>

        <aside className="dh-todo" aria-labelledby="todo-title">
          <h2 id="todo-title" className="dh-block-title">
            Cần làm
          </h2>

          <section
            className="dh-todo__group"
            data-testid="kpi-unpaid"
            aria-label="Hóa đơn chưa trả"
          >
            <p className="dh-todo__label">Còn phải trả</p>
            <p
              className={`dh-todo__amount${unpaidAmount > 0 ? " dh-todo__amount--debt" : ""}`}
            >
              {formatMoney(unpaidAmount)}
            </p>
            {unpaidCount > 0 ? (
              <>
                <ul className="dh-todo__list">
                  {invoiceItems.map((invoice) => (
                    <li key={invoice.id}>
                      <span>
                        Tháng {invoice.month}/{invoice.year} · Phòng{" "}
                        {invoice.room.code}
                      </span>
                      <MoneyText value={invoice.totalAmount} variant="debt" />
                    </li>
                  ))}
                </ul>
                <Link
                  to="/tenant/contracts?tab=invoices&status=UNPAID"
                  className="dh-arrow-link"
                >
                  Xem {formatNumber(unpaidCount)} hóa đơn chưa trả
                  <Icon as={ArrowRight} size={16} />
                </Link>
              </>
            ) : (
              <p className="dh-todo__note">Đã trả đủ tất cả hóa đơn.</p>
            )}
          </section>

          <section
            className="dh-todo__group"
            data-testid="kpi-pending-requests"
            aria-label="Yêu cầu thuê đang chờ"
          >
            <p className="dh-todo__label">Yêu cầu đang chờ chủ trọ trả lời</p>
            {pendingRequests > 0 ? (
              <>
                <ul className="dh-todo__list">
                  {requestItems.map((request) => (
                    <li key={request.id}>
                      <span>
                        Phòng {request.room.code} — {request.room.property.name}
                      </span>
                      <span className="dh-todo__date">
                        gửi {formatDate(request.createdAt)}
                      </span>
                    </li>
                  ))}
                </ul>
                <Link
                  to="/tenant/requests?status=PENDING"
                  className="dh-arrow-link"
                >
                  Xem yêu cầu
                  <Icon as={ArrowRight} size={16} />
                </Link>
              </>
            ) : (
              <p className="dh-todo__note">Không có yêu cầu nào đang chờ.</p>
            )}
          </section>
        </aside>
      </div>
    );
  };

  return (
    <>
      <PageHeader
        title={`Xin chào, ${user.fullName}`}
        description="Phòng bạn đang thuê, tiền cần trả và yêu cầu đang chờ."
        actions={
          <CtaButton
            icon={<Icon as={Search} size={18} />}
            onClick={() => navigate("/rooms")}
          >
            Tìm phòng
          </CtaButton>
        }
      />
      {renderBody()}
    </>
  );
}
