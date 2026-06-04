package backend2.demo.repository;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;
import backend2.demo.entity.ResetCode;

public interface ResetCodeRepository extends JpaRepository<ResetCode, Long> {
    Optional<ResetCode> findByEmail(String email);
    @Transactional
    void deleteByEmail(String email);
}
