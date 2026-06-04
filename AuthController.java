package backend2.demo.controller;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.Random;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import backend2.demo.entity.LogEntity;
import backend2.demo.entity.ResetCode;
import backend2.demo.entity.User;
import backend2.demo.repository.LogRepository;
import backend2.demo.repository.ResetCodeRepository;
import backend2.demo.repository.UserRepository;
import backend2.demo.service.EmailService;
import jakarta.annotation.PostConstruct;

@RestController
@RequestMapping("/auth")
@CrossOrigin(origins = "*", allowedHeaders = "*", methods = {
        RequestMethod.GET, RequestMethod.POST,
        RequestMethod.PUT, RequestMethod.DELETE,
        RequestMethod.OPTIONS
})
public class AuthController {

    @Autowired
    private UserRepository userRepo;
    @Autowired
    private ResetCodeRepository codeRepo;
    @Autowired
    private PasswordEncoder encoder;
    @Autowired
    private EmailService emailService;
    @Autowired
    private LogRepository logRepository;

    // Crée l'admin automatiquement au démarrage si n'existe pas
    @PostConstruct
    public void initAdmin() {
        if (userRepo.findByUsername("admin").isEmpty()) {
            User admin = new User();
            admin.setUsername("admin");
            admin.setPassword(encoder.encode("admin1234"));
            admin.setRole("ADMIN");
            admin.setEmail("admin@gmail.com");
            userRepo.save(admin);
            System.out.println("=== Admin créé: admin / admin1234 ===");
        }
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> body) {
        String email = body.get("email");
        String password = body.get("password");

        //  Cherche par email
        User user = userRepo.findByEmail(email).orElse(null);
        if (user == null || !encoder.matches(password, user.getPassword()))
            return ResponseEntity.status(401).body("Invalid credentials");

        LogEntity log = new LogEntity();
        log.setUsername(user.getUsername());
        log.setAction("LOGIN");
        log.setHostname("—");
        log.setDetail("Role: " + user.getRole());
        log.setDate(LocalDateTime.now());
        logRepository.save(log);

        return ResponseEntity.ok(Map.of(
                "token", generateToken(user),
                "role", user.getRole()));
    }

    private String generateToken(User user) {
        //  garde username dans le token pour les logs
        //String payload = user.getUsername() + ":" + user.getRole();
        String payload = user.getEmail() + ":" + user.getRole();
        return java.util.Base64.getEncoder().encodeToString(payload.getBytes());
    }

   //pour @gmail
   @PostMapping("/send-code")
   public ResponseEntity<String> sendCode(@RequestBody Map<String, String> body) {
    String email = body.get("email");
    
    //Validation @gmail
    if (email == null || !email.toLowerCase().endsWith("@gmail.com"))
        return ResponseEntity.badRequest().body("Email doit être @gmail.com");
    if (!userRepo.findByEmail(email).isPresent())
        return ResponseEntity.status(404).body("Aucun compte trouvé pour cet email");


    codeRepo.deleteByEmail(email);

    String code = String.format("%06d", new Random().nextInt(999999));
    ResetCode rc = new ResetCode();
    rc.setEmail(email.toLowerCase()); // toujours en minuscule
    rc.setCode(code);
    codeRepo.save(rc);

    emailService.sendCode(email, code);
    return ResponseEntity.ok("Code envoyé à " + email);
}

 

    @PostMapping("/reset-password")
    public ResponseEntity<String> reset(@RequestBody Map<String, String> body) {
        String email = body.get("email");
        String code = body.get("code");
        String newPass = body.get("newPassword");

        ResetCode rc = codeRepo.findByEmail(email).orElse(null);
        if (rc == null || !rc.getCode().equals(code))
            return ResponseEntity.status(400).body("Code invalide");

        // chercher par email directement, pas par username
        User user = userRepo.findByEmail(email).orElse(null);
        if (user == null)
            return ResponseEntity.status(404).body("Aucun compte trouvé pour " + email);

        user.setPassword(encoder.encode(newPass));
        userRepo.save(user);
        codeRepo.delete(rc);
        return ResponseEntity.ok("Mot de passe mis à jour ");
    }
}
